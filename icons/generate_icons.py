import os
from PIL import Image, ImageDraw

def create_icon(size):
    # Create image with alpha channel for transparency
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    
    # Scale coordinates based on size
    scale = size / 512.0
    
    # 1. Shadow
    if size >= 48:
        shadow_margin = 12 * scale
        draw.rounded_rectangle(
            [shadow_margin, shadow_margin + 6 * scale, size - shadow_margin, size - shadow_margin + 6 * scale],
            radius=90 * scale,
            fill=(0, 0, 0, 45)
        )
    
    # 2. Main Squircle App Icon Container (macOS style)
    margin = 20 * scale
    x0, y0 = margin, margin
    x1, y1 = size - margin, size - margin
    radius = 100 * scale
    
    # Draw dark background with outline
    draw.rounded_rectangle(
        [x0, y0, x1, y1],
        radius=radius,
        fill=(24, 24, 28, 255),
        outline=(50, 50, 60, 255),
        width=int(max(1, 4 * scale))
    )
    
    # Inside details (Camera Lens)
    cx, cy = size / 2.0, size / 2.0
    r_outer = 110 * scale
    r_inner = 80 * scale
    r_center = 40 * scale
    
    # Lens body
    draw.ellipse([cx - r_outer, cy - r_outer, cx + r_outer, cy + r_outer], fill=(40, 40, 50, 255), outline=(90, 100, 250, 255), width=int(max(1, 6 * scale)))
    
    # Inner lens ring
    draw.ellipse([cx - r_inner, cy - r_inner, cx + r_inner, cy + r_inner], fill=(15, 15, 20, 255), outline=(0, 198, 255, 255), width=int(max(1, 4 * scale)))
    
    # Center reflection
    draw.ellipse([cx - r_center, cy - r_center, cx + r_center, cy + r_center], fill=(30, 30, 45, 255))
    
    # Reflection highlight
    highlight_r = 15 * scale
    draw.ellipse([cx - highlight_r - 12*scale, cy - highlight_r - 12*scale, cx + highlight_r - 12*scale, cy + highlight_r - 12*scale], fill=(255, 255, 255, 150))
    
    # Orange recording/active dot
    dot_r = 12 * scale
    dot_cx = cx + r_outer * 0.6
    dot_cy = cy - r_outer * 0.6
    draw.ellipse([dot_cx - dot_r, dot_cy - dot_r, dot_cx + dot_r, dot_cy + dot_r], fill=(255, 80, 80, 255))
    
    # CleanShot style crosshair / focus lines around corners
    line_len = 24 * scale
    line_width = int(max(1, 4 * scale))
    color = (255, 255, 255, 180)
    
    # Focus brackets
    b_margin = 48 * scale
    # Top-Left
    draw.line([b_margin, b_margin, b_margin + line_len, b_margin], fill=color, width=line_width)
    draw.line([b_margin, b_margin, b_margin, b_margin + line_len], fill=color, width=line_width)
    # Top-Right
    draw.line([size - b_margin, b_margin, size - b_margin - line_len, b_margin], fill=color, width=line_width)
    draw.line([size - b_margin, b_margin, size - b_margin, b_margin + line_len], fill=color, width=line_width)
    # Bottom-Left
    draw.line([b_margin, size - b_margin, b_margin + line_len, size - b_margin], fill=color, width=line_width)
    draw.line([b_margin, size - b_margin, b_margin, size - b_margin - line_len], fill=color, width=line_width)
    # Bottom-Right
    draw.line([size - b_margin, size - b_margin, size - b_margin - line_len, size - b_margin], fill=color, width=line_width)
    draw.line([size - b_margin, size - b_margin, size - b_margin, size - b_margin - line_len], fill=color, width=line_width)
    
    return img

os.makedirs("/Users/kojak/geminiFolder/extensions/screenshot/icons", exist_ok=True)
for size in [16, 48, 128]:
    img = create_icon(size)
    img.save(f"/Users/kojak/geminiFolder/extensions/screenshot/icons/icon-{size}.png")
print("Icons generated successfully!")
