document.addEventListener('DOMContentLoaded', function () {
    const uploadInput = document.getElementById('image-upload');
    const uploadProxyBtn = document.getElementById('btn-upload-proxy');
    const uploadPlaceholder = document.getElementById('upload-placeholder');
    const cropperContainer = document.getElementById('cropper-container');
    const imageToCrop = document.getElementById('image-to-crop');
    const controlsPanel = document.getElementById('controls-panel');
    const btnProcess = document.getElementById('btn-process');
    const btnReset = document.getElementById('btn-reset');
    const countrySelect = document.getElementById('country-select');
    const gridCols = document.getElementById('grid-cols');
    const gridRows = document.getElementById('grid-rows');
    const resultSection = document.getElementById('result-section');
    const resultImage = document.getElementById('result-image');
    const btnDownload = document.getElementById('btn-download');

    let cropper = null;

    // Document Dimensions Mapping (width, height in mm)
    const dimensions = {
        '40x60': { width: 40, height: 60 },
        '50x60': { width: 50, height: 60 }
    };

    // Proxy click to hidden file input
    uploadProxyBtn.addEventListener('click', () => {
        uploadInput.click();
    });

    // Handle Drag and Drop
    const editorWrapper = document.querySelector('.editor-wrapper');

    editorWrapper.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.stopPropagation();
        editorWrapper.style.borderColor = 'var(--primary-color)';
        editorWrapper.style.backgroundColor = 'rgba(0,123,255,0.05)';
    });

    editorWrapper.addEventListener('dragleave', (e) => {
        e.preventDefault();
        e.stopPropagation();
        editorWrapper.style.borderColor = 'var(--border-color)';
        editorWrapper.style.backgroundColor = '#f8f9fa';
    });

    editorWrapper.addEventListener('drop', (e) => {
        e.preventDefault();
        e.stopPropagation();
        editorWrapper.style.borderColor = 'var(--border-color)';
        editorWrapper.style.backgroundColor = '#f8f9fa';

        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            handleFile(e.dataTransfer.files[0]);
        }
    });

    uploadInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files.length > 0) {
            handleFile(e.target.files[0]);
        }
    });

    function handleFile(file) {
        if (!file.type.match('image.*')) {
            alert('Please upload an image file (JPEG, PNG).');
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            imageToCrop.src = e.target.result;
            uploadPlaceholder.classList.add('hidden');
            cropperContainer.classList.remove('hidden');
            controlsPanel.classList.remove('hidden');
            uploadProxyBtn.classList.add('hidden');

            initCropper();
        };
        reader.readAsDataURL(file);
    }

    function initCropper() {
        if (cropper) {
            cropper.destroy();
        }

        const selectedDim = dimensions[countrySelect.value];
        const aspectRatio = selectedDim.width / selectedDim.height;

        cropper = new Cropper(imageToCrop, {
            aspectRatio: aspectRatio,
            viewMode: 1,
            dragMode: 'move',
            autoCropArea: 0.8,
            restore: false,
            guides: false,
            center: false,
            highlight: false,
            cropBoxMovable: true,
            cropBoxResizable: true,
            toggleDragModeOnDblclick: false,
            ready() {
                // Inject the face guide overlay into the crop box
                const cropBox = cropperContainer.querySelector('.cropper-crop-box');
                const existingGuide = cropBox.querySelector('.cropper-face-guide');

                if (!existingGuide) {
                    const guideHtml = `
                        <div class="cropper-face-guide">
                            <div class="guide-oval"></div>
                            <div class="guide-line top" title="Top of head"></div>
                            <div class="guide-line bottom" title="Chin"></div>
                        </div>
                    `;
                    cropBox.insertAdjacentHTML('beforeend', guideHtml);
                }
            }
        });
    }

    // Change Aspect Ratio on Country Change
    countrySelect.addEventListener('change', () => {
        if (cropper) {
            const selectedDim = dimensions[countrySelect.value];
            const aspectRatio = selectedDim.width / selectedDim.height;
            cropper.setAspectRatio(aspectRatio);
        }
    });

    // Reset workflow
    btnReset.addEventListener('click', () => {
        if (cropper) {
            cropper.destroy();
            cropper = null;
        }
        uploadInput.value = '';
        imageToCrop.src = '';
        uploadPlaceholder.classList.remove('hidden');
        cropperContainer.classList.add('hidden');
        controlsPanel.classList.add('hidden');
        uploadProxyBtn.classList.remove('hidden');
        resultSection.classList.add('hidden');

        // Scroll to top smoothly
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    // Process button click
    btnProcess.addEventListener('click', async () => {
        if (!cropper) return;

        const cropData = cropper.getData();
        const selectedDim = dimensions[countrySelect.value];
        const cols = parseInt(gridCols.value, 10);
        const rows = parseInt(gridRows.value, 10);

        if (cols < 1 || rows < 1) {
            alert('Please specify at least 1 column and 1 row.');
            return;
        }

        // We need the original file
        if (!uploadInput.files[0] && !imageToCrop.src.startsWith('data:')) {
            alert('Original file lost. Please re-upload.');
            return;
        }

        // Indicate processing
        const originalBtnText = btnProcess.innerText;
        btnProcess.innerText = 'Creating Grid...';
        btnProcess.disabled = true;

        try {
            // Get original file (from input or data transfer usually, but we stored data URI in src)
            // fetch to convert data URI to blob
            const responseUri = await fetch(imageToCrop.src);
            const blob = await responseUri.blob();

            const formData = new FormData();
            formData.append('file', blob, 'upload.jpg');
            formData.append('crop_x', cropData.x);
            formData.append('crop_y', cropData.y);
            formData.append('crop_width', cropData.width);
            formData.append('crop_height', cropData.height);
            formData.append('target_width_mm', selectedDim.width);
            formData.append('target_height_mm', selectedDim.height);
            formData.append('columns', cols);
            formData.append('rows', rows);

            const bgRemoval = document.getElementById('bg-removal').value;
            const wantsCmyk = document.getElementById('wants-cmyk').checked;
            formData.append('bg_removal', bgRemoval);
            formData.append('wants_cmyk', wantsCmyk);

            const response = await fetch('/process', {
                method: 'POST',
                body: formData
            });

            if (!response.ok) {
                throw new Error('Server returned an error');
            }

            const data = await response.json();

            resultImage.src = data.png;
            btnDownload.href = data.png;

            const btnDownloadCmyk = document.getElementById('btn-download-cmyk');
            if (data.cmyk) {
                btnDownloadCmyk.href = data.cmyk;
                btnDownloadCmyk.classList.remove('hidden');
            } else {
                btnDownloadCmyk.classList.add('hidden');
            }

            // Show result section
            resultSection.classList.remove('hidden');

            // Scroll to results
            resultSection.scrollIntoView({ behavior: 'smooth' });

        } catch (error) {
            console.error(error);
            alert('Failed to process image. Make sure the server is running.');
        } finally {
            btnProcess.innerText = originalBtnText;
            btnProcess.disabled = false;
        }
    });
});
