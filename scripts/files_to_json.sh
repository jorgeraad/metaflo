#!/bin/bash

# Help function
print_usage() {
    echo "Usage: $0 [options] <directory> <output.json>"
    echo "Options:"
    echo "  -h, --help                Show this help message"
    echo "  --ignore-patterns PATTERN Comma-separated list of regex patterns for files to ignore"
    echo
    echo "Arguments:"
    echo "  directory     The directory to process (required)"
    echo "  output.json   The output JSON file path (required)"
}

# Initialize variables
ignore_patterns=""
directory=""
output_file=""
args=()

# First pass: collect options and their values
while [[ $# -gt 0 ]]; do
    case $1 in
        -h|--help)
            print_usage
            exit 0
            ;;
        --ignore-patterns)
            if [ -z "$2" ]; then
                echo "Error: --ignore-patterns requires a value"
                exit 1
            fi
            ignore_patterns="$2"
            shift 2
            ;;
        *)
            # Store remaining arguments for second pass
            args+=("$1")
            shift
            ;;
    esac
done

# Second pass: handle positional arguments
if [ ${#args[@]} -eq 2 ]; then
    directory="${args[0]}"
    output_file="${args[1]}"
else
    echo "Error: Missing required arguments"
    print_usage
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

# Set up trap for cleanup
cleanup() {
    echo -e "\nCleaning up..."
    # Remove partial output file if it exists
    [ -f "$output_file" ] && rm -f "$output_file"
    exit 1
}

# Trap Ctrl+C (SIGINT) and call cleanup
trap cleanup INT

if [ ! -d "$directory" ]; then
    echo "Error: Directory '$directory' does not exist"
    exit 1
fi

# Function to check if a file is ignored by git
is_ignored() {
    local file="$1"
    if git rev-parse --git-dir > /dev/null 2>&1; then
        if git check-ignore -q "$file"; then
            return 0  # file is ignored
        else
            return 1  # file is not ignored
        fi
    else
        return 1  # not a git repo, don't ignore anything
    fi
}

# Function to check if multiple files are ignored by git
batch_is_ignored() {
    local files=("$@")
    if git rev-parse --git-dir > /dev/null 2>&1; then
        git check-ignore -z "${files[@]}" 2>/dev/null | tr '\0' '\n'
    fi
}

# Function to get ignored patterns from git
get_ignored_patterns() {
    if git rev-parse --git-dir > /dev/null 2>&1; then
        if [ -f ".gitignore" ]; then
            echo "Reading .gitignore patterns..." >&2
            while IFS= read -r pattern; do
                # Skip empty lines and comments
                [[ -z "$pattern" || "$pattern" == \#* ]] && continue
                # Clean up the pattern
                pattern="${pattern#/}"  # Remove leading slash if present
                pattern="${pattern%/}"  # Remove trailing slash if present
                # Add to find arguments if not empty
                if [ ! -z "$pattern" ]; then
                    echo "-o -path \"*/$pattern/*\" -o -path \"*/$pattern\""
                fi
            done < .gitignore
        fi
    fi
}

# Function to check if a file matches any of the ignore patterns
matches_ignore_pattern() {
    local file="$1"
    local patterns="$2"
    local matched_pattern_var="$3"  # Name of variable to store the matched pattern
    
    if [ -z "$patterns" ]; then
        return 1  # No patterns, don't ignore
    fi
    
    # Split patterns into array
    IFS=',' read -ra pattern_array <<< "$patterns"
    
    for pattern in "${pattern_array[@]}"; do
        # Remove escaped forward slashes for directory comparison
        local clean_pattern="${pattern//\\/}"
        
        # Handle directory patterns that end with '/'
        if [[ "$clean_pattern" == *"/" ]]; then
            # Remove trailing slash and check if file starts with this directory
            dir_pattern="${clean_pattern%/}"
            if [[ "$file" == "$dir_pattern"/* || "$file" == "$dir_pattern" ]]; then
                eval $matched_pattern_var=\$pattern
                return 0
            fi
            continue
        fi
        
        # Handle directory patterns without trailing slash
        if [[ "$clean_pattern" == *"/" ]]; then
            dir_pattern="${clean_pattern%/}"
            if [[ "$file" == "$dir_pattern"/* || "$file" == "$dir_pattern" ]]; then
                eval $matched_pattern_var=\$pattern
                return 0
            fi
            continue
        fi
        
        # Use perl for regex matching with proper path handling
        if perl -e '
            $file = $ARGV[0];
            $pattern = $ARGV[1];
            # Add path boundary for directory patterns
            if ($pattern =~ m{/$}) {
                $pattern = quotemeta($pattern);
                $pattern = "^" . $pattern . ".*";
            }
            # Ensure pattern is treated as full regex for file matches
            $pattern = "^.*$pattern" unless $pattern =~ /^\^/;
            exit(1) unless $file =~ /$pattern/;
        ' "$file" "$pattern" 2>/dev/null; then
            eval $matched_pattern_var=\$pattern
            return 0  # Match found, ignore the file
        fi
    done
    
    return 1  # No matches found
}

# Build the find command with proper path handling
echo "Finding files..."
cd "$directory" || exit 1  # Change to target directory to handle paths better

# Start with basic find command to exclude hidden files and common ignore patterns
find_cmd="find . -type f \
    ! -path '*/\.*' \
    ! -path '*/node_modules/*' \
    ! -path '*/dist/*' \
    ! -path '*/build/*' \
    ! -path '*/coverage/*' \
    ! -path '*/tmp/*' \
    ! -path '*/temp/*' \
    ! -path '*/.debug/*' \
    ! -path '*/logs/*' \
    ! -name '*.log' \
    ! -name '*.tsbuildinfo' \
    ! -name '.DS_Store'"

echo "Executing find command..." >&2

# Execute find command and collect files
files=()
while IFS= read -r file; do
    # Skip empty lines
    [ -z "$file" ] && continue
    # Remove leading ./ from file paths
    file="${file#./}"
    # Only include specific file types we care about
    if [[ $file =~ \.(ts|js|json|md|sh)$ ]]; then
        # Check if file matches any ignore pattern
        matched_pattern=""
        if ! matches_ignore_pattern "$file" "$ignore_patterns" matched_pattern; then
            files+=("$file")
            echo "Found file: $file"
        else
            echo "Ignoring file: $file (matches pattern: $matched_pattern)"
        fi
    fi
done < <(eval "$find_cmd")

echo "Found ${#files[@]} files to process"

# Start JSON output
echo "{" > "$output_file"

# Process files
first_file=true
for file in "${files[@]}"; do
    echo "Processing: $file"
    
    # Skip the output file itself
    if [ "$file" = "$(basename "$output_file")" ]; then
        echo "Skipping output file: $file"
        continue
    fi
    
    matched_pattern=""
    if matches_ignore_pattern "$file" "$ignore_patterns" matched_pattern; then
        echo "Ignoring file: $file (matches pattern: $matched_pattern)"
        continue
    fi
    
    # Add comma if not first entry
    if [ "$first_file" = true ]; then
        first_file=false
    else
        echo "," >> "$output_file"
    fi
    
    # Escape special characters in the file content
    content=$(perl -e '
        eval {
            local $/;
            my $content = <STDIN>;
            $content =~ s/\\/\\\\/g;
            $content =~ s/"/\\"/g;
            $content =~ s/\n/\\n/g;
            $content =~ s/\r/\\r/g;
            $content =~ s/\t/\\t/g;
            print $content;
        } or do {
            print STDERR "Error: $@";
            exit 1;
        }
    ' < "$file")
    
    if [ $? -ne 0 ]; then
        echo "Error processing content for file: $file"
        continue
    fi
    
    # Write the JSON key-value pair
    printf '  "%s": "%s"' "$file" "$content" >> "$output_file"
done

# Close the JSON object
echo -e "\n}" >> "$output_file"

# Validate JSON
if command -v jq &> /dev/null; then
    if ! jq empty "$output_file" > /dev/null 2>&1; then
        echo "Error: Generated invalid JSON file"
        exit 1
    fi
    echo "Successfully created valid JSON file: $output_file"
else
    echo "Warning: jq not installed, cannot validate JSON output"
fi