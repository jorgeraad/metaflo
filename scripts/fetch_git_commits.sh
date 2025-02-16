#!/bin/bash

# Help function
print_usage() {
    echo "Usage: $0 [options]"
    echo "Options:"
    echo "  --start-hash HASH    Start from this commit hash"
    echo "  --end-hash HASH      End at this commit hash"
    echo "  --start-date DATE    Start from this date (ISO format: YYYY-MM-DDTHH:MM:SS)"
    echo "  --end-date DATE      End at this date (ISO format: YYYY-MM-DDTHH:MM:SS)"
    echo "  --ignore-patterns P  Comma-separated list of regex patterns for files to ignore"
    echo
    echo "Note: Cannot combine --start-hash with --start-date or --end-hash with --end-date"
}

# Initialize variables
start_hash=""
end_hash=""
start_date=""
end_date=""
ignore_patterns=""

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --start-hash)
            if [ -z "$2" ]; then
                echo "Error: --start-hash requires a value"
                exit 1
            fi
            start_hash="$2"
            shift 2
            ;;
        --end-hash)
            if [ -z "$2" ]; then
                echo "Error: --end-hash requires a value"
                exit 1
            fi
            end_hash="$2"
            shift 2
            ;;
        --start-date)
            if [ -z "$2" ]; then
                echo "Error: --start-date requires a value"
                exit 1
            fi
            start_date="$2"
            shift 2
            ;;
        --end-date)
            if [ -z "$2" ]; then
                echo "Error: --end-date requires a value"
                exit 1
            fi
            end_date="$2"
            shift 2
            ;;
        --ignore-patterns)
            if [ -z "$2" ]; then
                echo "Error: --ignore-patterns requires a value"
                exit 1
            fi
            ignore_patterns="$2"
            shift 2
            ;;
        -h|--help)
            print_usage
            exit 0
            ;;
        *)
            echo "Unknown option: $1"
            print_usage
            exit 1
            ;;
    esac
done

# Check for conflicting parameters
if [ -n "$start_hash" ] && [ -n "$start_date" ]; then
    echo "Error: Cannot use both --start-hash and --start-date"
    exit 1
fi

if [ -n "$end_hash" ] && [ -n "$end_date" ]; then
    echo "Error: Cannot use both --end-hash and --end-date"
    exit 1
fi

# Validate regex patterns
if [ ! -z "$ignore_patterns" ]; then
    IFS=',' read -ra pattern_array <<< "$ignore_patterns"
    for pattern in "${pattern_array[@]}"; do
        if ! perl -e '
            eval { qr/'$pattern'/; 1 } or do {
                print STDERR "Error compiling pattern: $@";
                exit 1;
            };' 2>/dev/null
        then
            echo "Error: Invalid regex pattern '$pattern'"
            exit 1
        fi
    done
fi

# Check if we're in a git repository
if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    echo "[]"
    exit 0
fi

# Construct git log command with date and hash filters
git_log_cmd="git log --reverse"
if [ -n "$start_hash" ]; then
    git_log_cmd="$git_log_cmd $start_hash"
elif [ -n "$start_date" ]; then
    git_log_cmd="$git_log_cmd --since='$start_date'"
fi

if [ -n "$end_hash" ]; then
    git_log_cmd="$git_log_cmd ^$end_hash^"
elif [ -n "$end_date" ]; then
    git_log_cmd="$git_log_cmd --until='$end_date'"
fi

# Start the JSON array
echo "["

first=true

# Function to filter diff based on ignore patterns
filter_diff() {
    local diff="$1"
    local patterns="$2"
    
    if [ -z "$patterns" ]; then
        echo "$diff"
        return
    fi
    
    # Create a temporary file for the diff
    local tmp_diff=$(mktemp)
    echo "$diff" > "$tmp_diff"
    
    # Process the diff, excluding files matching any pattern
    local filtered_diff=""
    local in_file_block=false
    local current_file=""
    
    while IFS= read -r line; do
        if [[ $line =~ ^diff\ --git\ a/(.*)\ b/(.*) ]]; then
            # New diff block starts
            current_file="${BASH_REMATCH[2]}"
            in_file_block=false
            
            # Check if the file matches any ignore pattern
            local should_include=true
            if [ ! -z "$patterns" ]; then
                IFS=',' read -ra pattern_array <<< "$patterns"
                for pattern in "${pattern_array[@]}"; do
                    if echo "$current_file" | grep -qE "$pattern"; then
                        should_include=false
                        break
                    fi
                done
            fi
            
            if [ "$should_include" = true ]; then
                in_file_block=true
                filtered_diff+="${line}"$'\n'
            fi
        elif [ "$in_file_block" = true ]; then
            filtered_diff+="${line}"$'\n'
        fi
    done < "$tmp_diff"
    
    # Clean up
    rm "$tmp_diff"
    
    # Output filtered diff
    echo "${filtered_diff%$'\n'}"
}

# Loop through each commit
while read -r line; do
    if [[ $line =~ ^commit\ ([a-f0-9]+) ]]; then
        commit_hash="${BASH_REMATCH[1]}"
        
        # Get commit details using git show
        author=$(git show -s --format='%an' $commit_hash)
        date=$(git show -s --format='%aI' $commit_hash)
        message=$(git show -s --format='%s' $commit_hash | perl -p -e 's/\\/\\\\/g; s/"/\\"/g')
        body=$(git show -s --format='%b' $commit_hash | perl -p -e 's/\\/\\\\/g; s/"/\\"/g; s/\n/\\n/g')
        
        # Get the diff and filter it
        raw_diff=$(git show --pretty=format:"" --patch $commit_hash)
        filtered_diff=$(filter_diff "$raw_diff" "$ignore_patterns")
        
        # Only include commits that have remaining changes after filtering
        if [ ! -z "$filtered_diff" ]; then
            # Escape the filtered diff for JSON
            diff=$(echo "$filtered_diff" | perl -p -e 's/\\/\\\\/g; s/"/\\"/g; s/\n/\\n/g')
            
            if [ "$first" = true ]; then
                first=false
            else
                echo ","
            fi
            
            # Output JSON object for this commit
            cat << EOF
{
  "commit": "${commit_hash}",
  "date": "${date}",
  "author": "${author}",
  "message": "${message}",
  "body": "${body}",
  "diff": "${diff}"
}
EOF
        fi
    fi
done < <(eval "$git_log_cmd")

# Close the JSON array
echo "]"