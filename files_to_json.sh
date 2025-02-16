#!/bin/bash

# Help function
print_usage() {
    echo "Usage: $0 [options] <directory> <output.json>"
    echo "Options:"
    echo "  -h, --help    Show this help message"
    echo
    echo "Arguments:"
    echo "  directory     The directory to process (required)"
    echo "  output.json   The output JSON file path (required)"
}

# Parse command line arguments
if [ "$#" -lt 2 ]; then
    print_usage
    exit 1
fi

if [ "$1" == "-h" ] || [ "$1" == "--help" ]; then
    print_usage
    exit 0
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

directory="$1"
output_file="$2"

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
        files+=("$file")
        echo "Found file: $file"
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