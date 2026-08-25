import os
from PIL import Image, ImageDraw

os.makedirs('extension/icons', exist_ok=True)

def create_icon(size):
    # Super-sampled base
    scale = 4
    large_size = size * scale
    large_img = Image.new('RGBA', (large_size, large_size), (0, 0, 0, 0))
    l_draw = ImageDraw.Draw(large_img)
    
    # Draw gradient rounded rect
    for y in range(large_size):
        ratio = y / large_size
        r = int(124 * (1 - ratio) + 76 * ratio)
        g = int(58 * (1 - ratio) + 29 * ratio)
        b = int(237 * (1 - ratio) + 149 * ratio)
        l_draw.line([(0, y), (large_size, y)], fill=(r, g, b, 255))
        
    # Mask to rounded rectangle
    radius = int(size * 0.22)
    mask = Image.new('L', (large_size, large_size), 0)
    m_draw = ImageDraw.Draw(mask)
    m_draw.rounded_rectangle([(0, 0), (large_size, large_size)], radius=radius*scale, fill=255)
    large_img.putalpha(mask)
    
    # Draw glowing V emblem and sparkle
    v_draw = ImageDraw.Draw(large_img)
    v_stroke = int(large_size * 0.12)
    p1 = (large_size * 0.24, large_size * 0.28)
    p2 = (large_size * 0.50, large_size * 0.78)
    p3 = (large_size * 0.76, large_size * 0.28)
    
    v_draw.line([p1, p2, p3], fill=(255, 255, 255, 240), width=v_stroke, joint='round')
    v_draw.line([p1, p2, p3], fill=(245, 243, 255, 255), width=int(v_stroke * 0.7), joint='round')
    
    # AI star
    star_cx = large_size * 0.78
    star_cy = large_size * 0.24
    star_r = large_size * 0.10
    
    star_poly = [
        (star_cx, star_cy - star_r),
        (star_cx + star_r * 0.3, star_cy - star_r * 0.3),
        (star_cx + star_r, star_cy),
        (star_cx + star_r * 0.3, star_cy + star_r * 0.3),
        (star_cx, star_cy + star_r),
        (star_cx - star_r * 0.3, star_cy + star_r * 0.3),
        (star_cx - star_r, star_cy),
        (star_cx - star_r * 0.3, star_cy - star_r * 0.3),
    ]
    v_draw.polygon(star_poly, fill=(253, 224, 71, 255))
    
    final_icon = large_img.resize((size, size), Image.Resampling.LANCZOS)
    out_path = f'extension/icons/icon{size}.png'
    final_icon.save(out_path, 'PNG')
    print(f'Successfully generated {out_path}')

if __name__ == '__main__':
    for s in [16, 32, 48, 128]:
        create_icon(s)
    print('All icons generated successfully!')
