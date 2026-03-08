import io
import math
import base64
from fastapi import FastAPI, Request, File, UploadFile, Form
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from PIL import Image
import rembg

app = FastAPI()

app.mount("/static", StaticFiles(directory="static"), name="static")

templates = Jinja2Templates(directory="templates")

DPI = 300
MM_TO_INCH = 25.4

# Initialize rembg session globally
session = rembg.new_session("u2net")

@app.get("/", response_class=HTMLResponse)
async def home(request: Request):
    return templates.TemplateResponse("index.html", {"request": request})

@app.post("/process")
async def process_photo(
    file: UploadFile = File(...),
    crop_x: float = Form(...),
    crop_y: float = Form(...),
    crop_width: float = Form(...),
    crop_height: float = Form(...),
    target_width_mm: float = Form(...),
    target_height_mm: float = Form(...),
    columns: int = Form(...),
    rows: int = Form(...),
    bg_removal: str = Form("original"),
    wants_cmyk: str = Form("false")
):
    wants_cmyk_bool = wants_cmyk.lower() == "true"

    # Read the image
    contents = await file.read()
    image = Image.open(io.BytesIO(contents))
    
    # Background Removal
    if bg_removal != "original":
        # rembg returns an RGBA image
        image = rembg.remove(image, session=session)
        if bg_removal == "white":
            # Paste onto white background
            background = Image.new("RGBA", image.size, (255, 255, 255, 255))
            background.paste(image, mask=image)
            image = background.convert("RGB")
    else:
        # User didn't want background removed, ensure RGB/RGBA
        if image.mode not in ('RGB', 'RGBA'):
            image = image.convert('RGBA')

    # Crop the image
    left = int(crop_x)
    top = int(crop_y)
    right = int(crop_x + crop_width)
    bottom = int(crop_y + crop_height)
    
    cropped_img = image.crop((left, top, right, bottom))

    # Calculate target pixel size
    target_width_px = int(math.ceil((target_width_mm / MM_TO_INCH) * DPI))
    target_height_px = int(math.ceil((target_height_mm / MM_TO_INCH) * DPI))

    # Resize image
    resized_img = cropped_img.resize((target_width_px, target_height_px), Image.Resampling.LANCZOS)

    # Grid details
    margin_px = int(math.ceil((2.0 / MM_TO_INCH) * DPI)) # 2mm margin between photos
    
    canvas_width = (target_width_px * columns) + (margin_px * (columns + 1))
    canvas_height = (target_height_px * rows) + (margin_px * (rows + 1))
    
    # Create canvas
    canvas_color = (255, 255, 255, 0) if bg_removal == "transparent" else (255, 255, 255, 255)
    canvas_mode = 'RGBA' if bg_removal == "transparent" else 'RGB'
    canvas = Image.new(canvas_mode, (canvas_width, canvas_height), canvas_color)
    
    # Paste the photo into the grid
    for row in range(rows):
        for col in range(columns):
            x_offset = margin_px + col * (target_width_px + margin_px)
            y_offset = margin_px + row * (target_height_px + margin_px)
            if bg_removal == "transparent" or resized_img.mode == 'RGBA':
                canvas.paste(resized_img, (x_offset, y_offset), mask=resized_img)
            else:
                canvas.paste(resized_img, (x_offset, y_offset))

    response_data = {}

    # PNG bytes
    png_io = io.BytesIO()
    canvas.save(png_io, format='PNG', dpi=(DPI, DPI))
    png_b64 = base64.b64encode(png_io.getvalue()).decode('utf-8')
    response_data['png'] = f"data:image/png;base64,{png_b64}"

    # CMYK bytes
    if wants_cmyk_bool:
        if canvas.mode in ('RGBA', 'LA'):
            cmyk_canvas = Image.new("RGB", canvas.size, (255, 255, 255))
            cmyk_canvas.paste(canvas, mask=canvas.split()[3])
            cmyk_canvas = cmyk_canvas.convert('CMYK')
        else:
            cmyk_canvas = canvas.convert('CMYK')
            
        cmyk_io = io.BytesIO()
        cmyk_canvas.save(cmyk_io, format='JPEG', dpi=(DPI, DPI), quality=100)
        cmyk_b64 = base64.b64encode(cmyk_io.getvalue()).decode('utf-8')
        response_data['cmyk'] = f"data:image/jpeg;base64,{cmyk_b64}"

    return JSONResponse(content=response_data)
