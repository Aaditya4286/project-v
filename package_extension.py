import os, zipfile

def package():
    zip_filename = "vishwa-ai-extension.zip"
    source_dir = "extension"
    
    if os.path.exists(zip_filename):
        os.remove(zip_filename)
        
    with zipfile.ZipFile(zip_filename, 'w', zipfile.ZIP_DEFLATED) as zipf:
        for root, dirs, files in os.walk(source_dir):
            for file in files:
                file_path = os.path.join(root, file)
                # Archive name relative to extension folder
                archive_name = os.path.relpath(file_path, source_dir)
                zipf.write(file_path, archive_name)
                print(f"Added: {archive_name}")
                
    size_kb = os.path.getsize(zip_filename) / 1024
    print(f"\n[SUCCESS] Packaged '{zip_filename}' ({size_kb:.1f} KB)")
    print("Ready for upload to the Chrome Web Store Developer Console!")

if __name__ == "__main__":
    package()
