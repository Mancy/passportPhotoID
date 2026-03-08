# Passport Photo Pro

Passport Photo Pro is a web-based service providing an easy way to create compliant passport and ID photos. It features an intuitive UI for cropping and aligning faces to standard document sizes, an automated background removal tool powered by U^2-Net (`rembg`), and handles the generation of 300 DPI print-ready matrices in both PNG and CMYK JPEG formats.

## Features

- **Document Presets**: Quickly select sizing standards (e.g., Turkey Passport 50x60mm, Egypt ID 40x60mm).
- **Print Grids**: Generate print-ready grids by customizing the number of columns and rows.
- **AI Background Removal**: Built-in support for automatic background removal utilizing the high-performance `rembg` library. Choose between keeping the original background, converting to a white background, or creating a transparent PNG.
- **CMYK Support**: Option to download high-quality CMYK JPEG outputs for professional photo printing requirements.
- **Interactive Cropping**: Uses `cropper.js` to provide a drag-and-drop workspace with an alignment guide overlay (chin/top of head).

## Tech Stack

- **Backend**: FastAPI, Python
- **Image Processing**: Pillow (PIL), `rembg`
- **Frontend**: Vanilla HTML/CSS/JS, Jinja2 Templates, Cropper.js
- **Deployment**: Docker, Docker Compose

## Prerequisites

- Python 3.8+
- Docker and Docker Compose (if running via Docker)

## Installation & Running Locally

### Option 1: Using Docker (Recommended)

1. Clone the repository:
   ```bash
   git clone <repository-url>
   cd photoid
   ```

2. Run the application using Docker Compose:
   ```bash
   docker-compose up --build
   ```
   *Note: If `u2net.onnx` is placed in the project root, the docker-compose configuration mounts it to prevent re-downloading the model on every container build. Otherwise, the model will be automatically downloaded by `rembg` into the container.*

3. Open your browser and navigate to `http://localhost:8000`.

### Option 2: Running directly with Python

1. Clone the repository:
   ```bash
   git clone <repository-url>
   cd photoid
   ```

2. Create a virtual environment and activate it:
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows use `venv\Scripts\activate`
   ```

3. Install the required dependencies:
   ```bash
   pip install -r requirements.txt
   ```

4. Start the FastAPI development server:
   ```bash
   uvicorn main:app --host 0.0.0.0 --port 8000 --reload
   ```

5. Open your browser and navigate to `http://localhost:8000`.

## Notes on the AI Background Removal Model

This project uses `rembg` configured for CPU inference (`rembg[cpu]`). `rembg` relies on the `u2net.onnx` pre-trained model (approx. 175 MB). If the model is not found in the standard caching directory (`~/.u2net/u2net.onnx`), `rembg` will download it automatically during the first run. The `.gitignore` is configured to ignore the `u2net.onnx` file to avoid pushing a large binary file to the repository.

## License

This project is licensed under the MIT License.
