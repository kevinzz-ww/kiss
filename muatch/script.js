// script.js
const video = document.getElementById('videoElement');
const kissImage = document.getElementById('kissImage');
const kissSound = document.getElementById('kissSound');
const statusDiv = document.getElementById('status');

let faceMesh;
let faces = [];
let isAnimating = false;
let lastKissTime = 0;
const KISS_COOLDOWN_MS = 4000; // 4 seconds delay as requested

async function setupCamera() {
    try {
        statusDiv.innerText = "[1/3] Meminta izin kamera...";
        const stream = await navigator.mediaDevices.getUserMedia({
            video: { 
                width: { ideal: 1280 },
                height: { ideal: 720 }
            },
            audio: false
        });
        
        statusDiv.innerText = "[2/3] Kamera diizinkan, menghubungkan video...";
        video.srcObject = stream;
        
        return new Promise((resolve) => {
            video.onloadedmetadata = () => {
                resolve(video);
            };
        });
    } catch (err) {
        statusDiv.innerText = "Error mengakses kamera: " + err.message;
        console.error(err);
        throw err;
    }
}

async function main() {
    try {
        await setupCamera();
        
        statusDiv.innerText = "[3/3] Memutar video...";
        await video.play();

        statusDiv.innerText = "Sedang mengunduh AI Deteksi Wajah (butuh internet)...";
        // Load ml5 faceMesh model
        faceMesh = ml5.facemesh(video, modelLoaded);
        
        // Listen to new predictions
        faceMesh.on('predict', results => {
            faces = results;
            checkFaceAndAnimate();
        });
    } catch (e) {
        statusDiv.innerText = "Terjadi Kesalahan: " + e.message;
    }
}

function modelLoaded() {
    statusDiv.innerText = "BERHASIL! Model Siap! Mencari wajah...";
    setTimeout(() => {
        statusDiv.style.opacity = '0';
    }, 2000); // Hide status after 2 seconds
}

function checkFaceAndAnimate() {
    // If no face detected or currently animating, do nothing
    if (faces.length === 0 || isAnimating) {
        return;
    }

    const now = Date.now();
    // Check if 4 seconds have passed since the last kiss
    if (now - lastKissTime >= KISS_COOLDOWN_MS) {
        triggerKissAnimation(faces[0]);
    }
}

function triggerKissAnimation(face) {
    isAnimating = true;
    lastKissTime = Date.now();
    
    // FaceMesh provides 468 3D landmarks. 
    // Left cheek is around index 234. Right cheek is around 454.
    const leftCheek = face.scaledMesh[234];
    const rightCheek = face.scaledMesh[454];
    
    // Calculate face width (distance between cheeks) to determine scale
    const faceWidth = Math.sqrt(
        Math.pow(rightCheek[0] - leftCheek[0], 2) + 
        Math.pow(rightCheek[1] - leftCheek[1], 2)
    );
    
    // Set dynamic image size based on face width (e.g. 50% of face width)
    const imgSize = Math.max(50, faceWidth * 0.6); // minimum 50px

    const cheekPoint = leftCheek; // Target left cheek
    
    // Video element dimensions and position
    const rect = video.getBoundingClientRect();
    
    // The video is mirrored in CSS (transform: scaleX(-1)), so we need to invert the X coordinate calculation
    const videoWidth = video.videoWidth;
    const videoHeight = video.videoHeight;
    
    const scaleX = rect.width / videoWidth;
    const scaleY = rect.height / videoHeight;
    
    // Invert X because of CSS mirror
    let cheekX = cheekPoint[0];
    const mirroredX = videoWidth - cheekX; 
    
    const targetX = rect.left + (mirroredX * scaleX);
    const targetY = rect.top + (cheekPoint[1] * scaleY);
    
    // Start position: randomly outside the screen on the left or right
    const isFromLeft = Math.random() > 0.5;
    const startX = isFromLeft ? -150 : window.innerWidth + 150;
    const startY = Math.random() * window.innerHeight;
    
    // Set the image source based on where it's coming from
    kissImage.src = isFromLeft ? 'kiss_left.png' : 'kiss_right.png';
    
    // Set initial position and size
    kissImage.style.display = 'block';
    kissImage.style.transition = 'none';
    kissImage.style.width = `${imgSize}px`;
    kissImage.style.height = 'auto'; // keep aspect ratio
    kissImage.style.left = `${startX}px`;
    kissImage.style.top = `${startY}px`;
    kissImage.style.transform = `scale(0.2) ${isFromLeft ? 'scaleX(1)' : 'scaleX(-1)'}`;
    kissImage.style.opacity = '0';
    
    // Force reflow
    void kissImage.offsetWidth;
    
    // Start animation
    kissImage.style.transition = 'all 1.2s cubic-bezier(0.34, 1.56, 0.64, 1)'; // Bouncy effect
    // We adjust the final position slightly since the image size is now dynamic
    kissImage.style.left = `${targetX - (imgSize / 2)}px`;
    kissImage.style.top = `${targetY - (imgSize / 2)}px`;
    kissImage.style.transform = `scale(1) ${isFromLeft ? 'scaleX(1)' : 'scaleX(-1)'}`;
    kissImage.style.opacity = '1';
    
    // Wait for animation to finish to play sound
    setTimeout(() => {
        // Play sound
        kissSound.currentTime = 0;
        let playPromise = kissSound.play();
        if (playPromise !== undefined) {
            playPromise.catch(error => {
                console.log("Audio play prevented by browser, click first to enable.", error);
            });
        }
        
        // Hide image after a short delay
        setTimeout(() => {
            kissImage.style.transition = 'opacity 0.4s ease';
            kissImage.style.opacity = '0';
            
            setTimeout(() => {
                kissImage.style.display = 'none';
                isAnimating = false;
            }, 400);
        }, 800); // 0.8s kiss duration
        
    }, 1200); // Matches transition duration
}

// Start application
window.onload = main;
