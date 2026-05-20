import os
from PIL import Image

logo_path = "/Users/kojak/geminiFolder/extensions/screenshot/gabbyScreenshot-logo.png"
output_dir = "/Users/kojak/geminiFolder/extensions/screenshot/icons"

if not os.path.exists(logo_path):
    print(f"Error: Logo file not found at {logo_path}")
    exit(1)

try:
    img = Image.open(logo_path)
    os.makedirs(output_dir, exist_ok=True)
    
    for size in [16, 48, 128]:
        resized_img = img.resize((size, size), Image.Resampling.LANCZOS)
        resized_img.save(os.path.join(output_dir, f"icon-{size}.png"))
        print(f"Generated icon-{size}.png")
        
    print("Icons generated successfully from logo!")
except Exception as e:
    print(f"Error generating icons: {e}")
