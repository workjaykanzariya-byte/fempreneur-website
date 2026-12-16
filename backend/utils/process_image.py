import os, sys, math
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance
import numpy as np
import rembg

TEMPLATE_W = 1600
TEMPLATE_H = 1900
BG_COLOR = (214, 214, 216, 255)  # #D6D6D8 matching all website winner photos

_cached_template = None
_cached_session = None

def get_template():
    """Generates and returns the clean #D6D6D8 Full HD (1600x1900 RGBA) background."""
    global _cached_template
    if _cached_template is not None:
        return _cached_template.copy()

    _cached_template = Image.new('RGBA', (TEMPLATE_W, TEMPLATE_H), BG_COLOR)
    return _cached_template.copy()

def remove_background(img_pil):
    """Cleanly removes original background using rembg neural network."""
    global _cached_session
    if _cached_session is None:
        _cached_session = rembg.new_session('u2net')
    return rembg.remove(img_pil, session=_cached_session)

def process_woman_image(input_img, target_height_ratio=0.88):
    """
    Takes an input image (PIL Image or file path), removes background,
    and composites onto the exact reference background template.
    Returns RGB PIL Image ready for saving.
    """
    if isinstance(input_img, str):
        img = Image.open(input_img).convert('RGB')
    else:
        img = input_img.convert('RGB')
        
    # 1. AI Background Removal
    cutout = remove_background(img)
    
    # 2. Extract bounding box of person
    arr = np.array(cutout)
    alpha = arr[:, :, 3]
    y_idx, x_idx = np.where(alpha > 12)
    
    if len(y_idx) == 0 or len(x_idx) == 0:
        cropped_cutout = cutout
    else:
        cropped_cutout = cutout.crop((x_idx.min(), y_idx.min(), x_idx.max() + 1, y_idx.max() + 1))
        
    # 3. Scale person to fit cleanly in Full HD 1600x1900 canvas with natural headroom
    target_h = int(TEMPLATE_H * target_height_ratio)
    scale = target_h / cropped_cutout.height
    tw = int(cropped_cutout.width * scale)
    th = int(target_h)

    max_w = int(TEMPLATE_W * 0.94)
    if tw > max_w:
        scale = max_w / cropped_cutout.width
        tw = int(max_w)
        th = int(cropped_cutout.height * scale)

    person_scaled = cropped_cutout.resize((tw, th), Image.Resampling.LANCZOS)
    r, g, b, a = person_scaled.split()
    rgb_crisp = ImageEnhance.Sharpness(Image.merge('RGB', (r, g, b))).enhance(1.12)
    r2, g2, b2 = rgb_crisp.split()
    person_scaled = Image.merge('RGBA', (r2, g2, b2, a))




    # 4. Position person centered horizontally and anchored cleanly at the bottom
    px = (TEMPLATE_W - tw) // 2
    py = TEMPLATE_H - th

    template = get_template()
    person_layer = Image.new('RGBA', (TEMPLATE_W, TEMPLATE_H), (0, 0, 0, 0))
    person_layer.paste(person_scaled, (px, py), person_scaled)

    final_composite = Image.alpha_composite(template, person_layer)
    return final_composite.convert('RGB')

def process_file_in_place(file_path):
    try:
        processed = process_woman_image(file_path)
        ext = os.path.splitext(file_path)[1].lower()
        if ext in ['.jpg', '.jpeg']:
            processed.save(file_path, format='JPEG', quality=95)
        else:
            processed.save(file_path, format='PNG')
        return True
    except Exception as e:
        print(f"Error in process_file_in_place for {file_path}: {e}")
        return False

if __name__ == '__main__':
    if len(sys.argv) > 1:
        target_path = sys.argv[1]
        ok = process_file_in_place(target_path)
        if ok:
            print(f"SUCCESS: Processed {target_path}")
            sys.exit(0)
        else:
            print(f"FAILED: Could not process {target_path}")
            sys.exit(1)
    else:
        print("Usage: python process_image.py <image_path>")
