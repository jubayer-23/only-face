// face-recognition.js - Face Recognition using Face++ API via the backend

let faceApiModelsLoaded = false;

async function initializeFaceApi() {
    faceApiModelsLoaded = true;
    console.log("Face recognition initialized (using Face++ backend API)");
    return true;
}

function areFaceModelsReady() {
    return faceApiModelsLoaded;
}

async function captureImageFromVideo(videoElement) {
    return new Promise((resolve, reject) => {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");

        canvas.width = videoElement.videoWidth;
        canvas.height = videoElement.videoHeight;

        ctx.drawImage(videoElement, 0, 0, canvas.width, canvas.height);

        canvas.toBlob((blob) => {
            if (blob) {
                resolve(blob);
            } else {
                reject(new Error("Failed to capture image"));
            }
        }, "image/jpeg", 0.9);
    });
}

async function registerFace(videoElement, displayName) {
    try {
        console.log("Capturing image for registration...");
        const imageBlob = await captureImageFromVideo(videoElement);

        const formData = new FormData();
        formData.append("image", imageBlob, "face.jpg");
        formData.append("displayName", displayName || "Anonymous");

        console.log("Sending registration request to API...");
        const response = await fetch("/api/auth/register", {
            method: "POST",
            body: formData
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || "Registration failed");
        }

        console.log("Registration successful:", result);
        return {
            success: true,
            faceId: result.faceId,
            name: result.name,
            sessionId: result.sessionId
        };
    } catch (error) {
        console.error("Registration error:", error);
        return { success: false, error: error.message || "Registration failed" };
    }
}

async function recognizeFace(videoElement) {
    try {
        console.log("Capturing image for recognition...");
        const imageBlob = await captureImageFromVideo(videoElement);

        const formData = new FormData();
        formData.append("image", imageBlob, "face.jpg");

        console.log("Sending recognition request to API...");
        const response = await fetch("/api/auth/login", {
            method: "POST",
            body: formData
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || "Recognition failed");
        }

        console.log("Recognition successful:", result);
        return {
            success: true,
            faceId: result.userId,
            name: result.user.name,
            confidence: result.confidence,
            sessionId: result.sessionId
        };
    } catch (error) {
        console.error("Recognition error:", error);
        return { success: false, error: error.message || "Face not recognized" };
    }
}

function loadRegisteredFaces() {
    return {};
}

function saveRegisteredFaces(faces) {
    // Server-side storage handles registered faces now.
}

function generateFaceId() {
    return "face_" + Date.now() + "_" + Math.random().toString(36).substr(2, 9);
}
