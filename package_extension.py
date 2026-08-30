import os, zipfile, json

def package_chrome():
    zip_filename = "vishwa-ai-extension.zip"
    source_dir = "extension"
    
    if os.path.exists(zip_filename):
        os.remove(zip_filename)
        
    with zipfile.ZipFile(zip_filename, 'w', zipfile.ZIP_DEFLATED) as zipf:
        for root, dirs, files in os.walk(source_dir):
            for file in files:
                file_path = os.path.join(root, file)
                archive_name = os.path.relpath(file_path, source_dir)
                zipf.write(file_path, archive_name)
                
    size_kb = os.path.getsize(zip_filename) / 1024
    print(f"[SUCCESS] Packaged Chrome / Edge: '{zip_filename}' ({size_kb:.1f} KB)")

def package_firefox():
    zip_filename = "vishwa-ai-firefox.zip"
    source_dir = "extension"
    
    if os.path.exists(zip_filename):
        os.remove(zip_filename)
        
    # Read manifest and adapt for Firefox
    with open(os.path.join(source_dir, "manifest.json"), "r", encoding="utf-8") as f:
        manifest_data = json.load(f)
        
    # Firefox MV3 uses background.scripts and requires gecko ID
    firefox_manifest = dict(manifest_data)
    firefox_manifest["background"] = {
        "scripts": ["background.js"]
    }
    firefox_manifest["browser_specific_settings"] = {
        "gecko": {
            "id": "vishwa-ai@antigravity.io",
            "strict_min_version": "109.0"
        }
    }
    
    with zipfile.ZipFile(zip_filename, 'w', zipfile.ZIP_DEFLATED) as zipf:
        for root, dirs, files in os.walk(source_dir):
            for file in files:
                file_path = os.path.join(root, file)
                archive_name = os.path.relpath(file_path, source_dir)
                if archive_name == "manifest.json":
                    zipf.writestr("manifest.json", json.dumps(firefox_manifest, indent=2))
                else:
                    zipf.write(file_path, archive_name)
                    
    size_kb = os.path.getsize(zip_filename) / 1024
    print(f"[SUCCESS] Packaged Firefox AMO: '{zip_filename}' ({size_kb:.1f} KB)")

if __name__ == "__main__":
    package_chrome()
    package_firefox()
    print("\nReady for upload to Chrome Web Store, Edge Add-ons, and Firefox AMO!")
