#!/bin/bash

# Help function
print_usage() {
    echo "Usage: $0 [options]"
    echo "Options:"
    echo "  --start-hash HASH    Start from this commit hash"
    echo "  --end-hash HASH      End at this commit hash"
    echo "  --start-date DATE    Start from this date (ISO format: YYYY-MM-DDTHH:MM:SS)"
    echo "  --end-date DATE      End at this date (ISO format: YYYY-MM-DDTHH:MM:SS)"
    echo
    echo "Note: Cannot combine --start-hash with --start-date or --end-hash with --end-date"
}

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --start-hash)
            start_hash="$2"
            shift 2
            ;;
        --end-hash)
            end_hash="$2"
            shift 2
            ;;
        --start-date)
            start_date="$2"
            shift 2
            ;;
        --end-date)
            end_date="$2"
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

# Loop through each commit
eval "$git_log_cmd" | while read -r line; do
    if [[ $line =~ ^commit\ ([a-f0-9]+) ]]; then
        commit_hash="${BASH_REMATCH[1]}"
        
        # Get commit details using git show
        author=$(git show -s --format='%an' $commit_hash)
        date=$(git show -s --format='%aI' $commit_hash)
        message=$(git show -s --format='%s' $commit_hash | sed 's/"/\\"/g')
        body=$(git show -s --format='%b' $commit_hash | perl -p -e 's/\\/\\\\/g; s/"/\\"/g; s/\n/\\n/g')
        
        # Get the diff and escape special characters
        diff=$(git show --pretty=format:"" --patch $commit_hash | perl -p -e 's/\\/\\\\/g; s/"/\\"/g; s/\n/\\n/g')
        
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
done

# Close the JSON array
echo "]"