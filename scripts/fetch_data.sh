#!/bin/bash

# Help function
print_usage() {
    echo "Usage: $0 [options]"
    echo "Options:"
    echo "  --start-hash HASH      Start from this commit hash"
    echo "  --end-hash HASH        End at this commit hash"
    echo "  --start-date DATE      Start from this date (ISO format: YYYY-MM-DDTHH:MM:SS)"
    echo "  --end-date DATE        End at this date (ISO format: YYYY-MM-DDTHH:MM:SS)"
    echo "  --ignore-patterns P    Comma-separated list of regex patterns for files to ignore"
    echo "  --output-dir DIR       Directory to store output files (default: data)"
    echo
    echo "Note: Cannot combine --start-hash with --start-date or --end-hash with --end-date"
}

# Initialize variables
start_hash=""
end_hash=""
start_date=""
end_date=""
ignore_patterns=""
output_dir="data"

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
        --output-dir)
            if [ -z "$2" ]; then
                echo "Error: --output-dir requires a value"
                exit 1
            fi
            output_dir="$2"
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

# Ensure scripts directory is in the same location as this script
SCRIPT_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"

# Create output directory if it doesn't exist
mkdir -p "$output_dir"

# Build commit fetch command
commit_cmd="$SCRIPT_DIR/fetch_git_commits.sh"
if [ ! -z "$start_hash" ]; then
    commit_cmd="$commit_cmd --start-hash $start_hash"
fi
if [ ! -z "$end_hash" ]; then
    commit_cmd="$commit_cmd --end-hash $end_hash"
fi
if [ ! -z "$start_date" ]; then
    commit_cmd="$commit_cmd --start-date \"$start_date\""
fi
if [ ! -z "$end_date" ]; then
    commit_cmd="$commit_cmd --end-date \"$end_date\""
fi
if [ ! -z "$ignore_patterns" ]; then
    commit_cmd="$commit_cmd --ignore-patterns \"$ignore_patterns\""
fi

# Run the commit fetch command
echo "Fetching git commits..."
eval "$commit_cmd" > "$output_dir/commits.json"

# Run the files to json command with the same ignore patterns
echo "Converting files to JSON..."
"$SCRIPT_DIR/files_to_json.sh" ${ignore_patterns:+--ignore-patterns "$ignore_patterns"} "." "$output_dir/repo_files.json"

echo "Data collection complete. Files saved to:"
echo "- $output_dir/commits.json"
echo "- $output_dir/repo_files.json"