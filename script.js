// ====================================================
// VEO3 AI CLONE — ANIMATED MOVIE GENERATOR ENGINE
// Generates real AI images → animates into movie video
// Uses Pollinations.ai FREE image API (no key needed)
// ====================================================

document.addEventListener('DOMContentLoaded', () => {

    // ====================================
    // STATE
    // ====================================
    let selectedModel = 'ltx-2';
    let selectedModelLabel = 'LTX-2.3 (Free)';
    let isModelFree = true;
    let selectedDuration = 5;
    let isGenerating = false;
    let currentBlobUrl = null;

    // ====================================
    // DOM REFS
    // ====================================
    const promptInput = document.getElementById('prompt-input');
    const apiKeyInput = document.getElementById('api-key-input');
    const generateBtn = document.getElementById('btn-generate');
    const toolSection = document.getElementById('tool-section');
    const generationResult = document.getElementById('generation-result');
    const loadingAnimation = document.getElementById('loading-animation');
    const loadingText = document.getElementById('loading-text');
    const loadingSubtext = document.getElementById('loading-subtext');
    const loadingModelInfo = document.getElementById('loading-model-info');
    const progressFill = document.getElementById('progress-fill');
    const errorDisplay = document.getElementById('error-display');
    const errorMessage = document.getElementById('error-message');
    const resultVideo = document.getElementById('result-video');
    const resultImage = document.getElementById('result-image');
    const videoPlayer = document.getElementById('result-video-player');
    const imageDisplay = document.getElementById('result-image-display');
    const resultPromptDisplay = document.getElementById('result-prompt-display');
    const closeResultBtn = document.getElementById('btn-close-result');
    const modelSelector = document.getElementById('model-selector');
    const modelDropdown = document.getElementById('model-dropdown');
    const modelSelected = modelSelector.querySelector('.model-selected');

    // ====================================
    // MODEL SELECTOR
    // ====================================
    modelSelected.addEventListener('click', (e) => {
        e.stopPropagation();
        modelSelector.classList.toggle('open');
    });

    document.querySelectorAll('.model-option').forEach(option => {
        option.addEventListener('click', () => {
            selectedModel = option.dataset.model;
            selectedModelLabel = option.dataset.label;
            isModelFree = option.dataset.free === 'true';
            modelSelected.querySelector('span').textContent = selectedModelLabel;
            document.querySelectorAll('.model-option').forEach(o => o.classList.remove('selected'));
            option.classList.add('selected');
            modelSelector.classList.remove('open');
        });
    });

    document.addEventListener('click', () => modelSelector.classList.remove('open'));

    // ====================================
    // DURATION
    // ====================================
    document.querySelectorAll('.duration-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.duration-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            selectedDuration = parseInt(btn.dataset.duration);
        });
    });

    // ====================================
    // API KEY TOGGLE
    // ====================================
    document.getElementById('btn-toggle-key').addEventListener('click', () => {
        apiKeyInput.type = apiKeyInput.type === 'password' ? 'text' : 'password';
    });

    // ====================================
    // EXAMPLE CARDS
    // ====================================
    document.querySelectorAll('.example-card').forEach(card => {
        card.addEventListener('click', () => {
            promptInput.value = card.dataset.prompt;
            promptInput.focus();
            promptInput.style.borderColor = 'var(--accent-purple)';
            promptInput.style.boxShadow = '0 0 0 3px rgba(124, 58, 237, 0.2)';
            setTimeout(() => { promptInput.style.borderColor = ''; promptInput.style.boxShadow = ''; }, 1500);
        });
    });

    // ====================================
    // GENERATE BUTTON
    // ====================================
    generateBtn.addEventListener('click', () => {
        if (isGenerating) return;
        const prompt = promptInput.value.trim();
        if (!prompt) {
            promptInput.focus();
            promptInput.style.borderColor = '#ef4444';
            setTimeout(() => { promptInput.style.borderColor = ''; }, 3000);
            return;
        }
        startGeneration(prompt);
    });

    // ====================================
    // MAIN GENERATION PIPELINE
    // ====================================
    async function startGeneration(prompt) {
        isGenerating = true;
        generateBtn.classList.add('generating');

        toolSection.style.display = 'none';
        generationResult.style.display = 'block';
        loadingAnimation.style.display = 'flex';
        errorDisplay.style.display = 'none';
        resultVideo.style.display = 'none';
        resultImage.style.display = 'none';
        progressFill.style.width = '0%';

        if (currentBlobUrl) { URL.revokeObjectURL(currentBlobUrl); currentBlobUrl = null; }

        const ratio = document.querySelector('input[name="ratio"]:checked').value;
        const enhance = document.getElementById('prompt-enhancement').checked;
        resultPromptDisplay.textContent = `Prompt: "${prompt}"`;
        loadingModelInfo.textContent = `Creating ${selectedDuration}s animated movie • ${ratio}`;

        try {
            // ── STEP 1: Generate scene descriptions from prompt ──
            const scenes = generateScenePrompts(prompt, enhance);
            const totalScenes = scenes.length;

            // ── STEP 2: Generate AI images for each scene ──
            updateLoading('Generating AI artwork for your scenes...', `Creating ${totalScenes} scenes with AI`, 5);

            const width = ratio === '16:9' ? 1024 : 576;
            const height = ratio === '16:9' ? 576 : 1024;

            // Load images SEQUENTIALLY to avoid rate limiting
            const loadedImages = [];
            for (let i = 0; i < scenes.length; i++) {
                const imgUrl = `/api/image/${encodeURIComponent(scenes[i])}?width=${width}&height=${height}&seed=${Date.now() + i * 100}&nologo=true`;
                updateLoading(`Generating scene ${i + 1} of ${scenes.length}...`, 'AI is creating your artwork — please wait', 5 + (i / scenes.length) * 60);
                
                const img = await loadImageFromUrl(imgUrl, i, scenes.length);
                if (img) loadedImages.push(img);
                
                // Small delay between requests to avoid rate limits
                if (i < scenes.length - 1) {
                    await new Promise(r => setTimeout(r, 1500));
                }
            }

            if (loadedImages.length === 0) throw new Error('Failed to generate AI images. Please check your internet connection and try again.');

            // ── STEP 3: Create animated video from images ──
            updateLoading('Rendering animated movie...', `Compositing ${loadedImages.length} scenes with effects`, 70);

            const videoBlob = await renderAnimatedVideo(loadedImages, prompt, selectedDuration, width, height);

            // ── STEP 4: Show result ──
            progressFill.style.width = '100%';
            loadingText.textContent = '✨ Your animated movie is ready!';

            currentBlobUrl = URL.createObjectURL(videoBlob);

            setTimeout(() => {
                loadingAnimation.style.display = 'none';
                resultVideo.style.display = 'block';
                videoPlayer.src = currentBlobUrl;
                videoPlayer.load();
                videoPlayer.play().catch(() => {});
            }, 600);

        } catch (err) {
            console.error('[Veo3] Error:', err);
            loadingAnimation.style.display = 'none';
            errorDisplay.style.display = 'flex';
            errorMessage.textContent = err.message || 'Something went wrong. Check your connection and try again.';
        }

        isGenerating = false;
        generateBtn.classList.remove('generating');
    }

    function updateLoading(text, sub, pct) {
        loadingText.textContent = text;
        loadingSubtext.textContent = sub;
        progressFill.style.width = pct + '%';
    }

    // ====================================
    // SCENE PROMPT GENERATOR
    // ====================================
    function generateScenePrompts(userPrompt, enhance) {
        // Create varied scene descriptions from the user's prompt
        const numScenes = selectedDuration <= 5 ? 4 : 6;
        const styles = [
            'cinematic wide shot, dramatic lighting, 4K, ultra detailed',
            'close-up dramatic angle, vivid colors, cinematic bokeh',
            'aerial establishing shot, golden hour, breathtaking vista',
            'artistic side profile, moody atmosphere, volumetric fog',
            'dynamic action shot, motion blur, epic scale',
            'serene peaceful moment, soft pastel tones, dreamy glow'
        ];

        const scenes = [];
        for (let i = 0; i < numScenes; i++) {
            let scenePrompt = userPrompt;
            if (enhance) {
                scenePrompt += `, ${styles[i % styles.length]}, animated movie style, Pixar quality, high detail`;
            } else {
                scenePrompt += `, ${styles[i % styles.length]}`;
            }
            scenes.push(scenePrompt);
        }
        return scenes;
    }

    // ====================================
    // LOAD IMAGE (via local proxy — no CORS issues)
    // ====================================
    function loadImageFromUrl(url, index, total) {
        return new Promise((resolve) => {
            const img = new Image();
            // No crossOrigin needed — images come from same origin via proxy
            img.onload = () => {
                const pct = 10 + ((index + 1) / total) * 55;
                updateLoading(
                    `Generated scene ${index + 1} of ${total}`,
                    'AI is painting your scenes...',
                    Math.min(pct, 65)
                );
                resolve(img);
            };
            img.onerror = () => {
                console.warn(`[Veo3] Scene ${index + 1} failed to load, retrying...`);
                // Retry once with different seed
                const retryImg = new Image();
                retryImg.onload = () => resolve(retryImg);
                retryImg.onerror = () => {
                    console.warn(`[Veo3] Scene ${index + 1} retry also failed`);
                    resolve(null);
                };
                retryImg.src = url + '&retry=1&seed=' + (Date.now() + Math.random() * 1000);
            };
            img.src = url;
        });
    }

    // ====================================
    // ANIMATED VIDEO RENDERER
    // ====================================
    async function renderAnimatedVideo(images, prompt, duration, canvasW, canvasH) {
        return new Promise((resolve, reject) => {
            const canvas = document.createElement('canvas');
            canvas.width = canvasW;
            canvas.height = canvasH;
            const ctx = canvas.getContext('2d');

            const fps = 30;
            const totalFrames = duration * fps;
            const framesPerScene = Math.floor(totalFrames / images.length);
            const transitionFrames = Math.floor(fps * 0.8); // 0.8s crossfade

            // Particles
            const particles = [];
            for (let i = 0; i < 40; i++) {
                particles.push({
                    x: Math.random() * canvasW,
                    y: Math.random() * canvasH,
                    size: Math.random() * 3 + 0.5,
                    speedX: (Math.random() - 0.5) * 1.5,
                    speedY: -(Math.random() * 1.5 + 0.3),
                    opacity: Math.random() * 0.4 + 0.1,
                    hue: Math.random() * 60 + 30
                });
            }

            // Ken Burns configs per scene
            const kenBurns = images.map(() => ({
                startScale: 1.0 + Math.random() * 0.15,
                endScale: 1.1 + Math.random() * 0.15,
                startX: (Math.random() - 0.5) * 60,
                startY: (Math.random() - 0.5) * 40,
                endX: (Math.random() - 0.5) * 60,
                endY: (Math.random() - 0.5) * 40
            }));

            // Start recording
            let stream;
            try {
                stream = canvas.captureStream(fps);
            } catch (e) {
                reject(new Error('Canvas recording not supported in this browser.'));
                return;
            }

            let mimeType = 'video/webm;codecs=vp9';
            if (!MediaRecorder.isTypeSupported(mimeType)) {
                mimeType = 'video/webm;codecs=vp8';
                if (!MediaRecorder.isTypeSupported(mimeType)) {
                    mimeType = 'video/webm';
                }
            }

            const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4000000 });
            const chunks = [];
            recorder.ondataavailable = e => { if (e.data.size > 0) chunks.push(e.data); };
            recorder.onstop = () => {
                const blob = new Blob(chunks, { type: 'video/webm' });
                resolve(blob);
            };
            recorder.onerror = (e) => reject(new Error('Recording failed: ' + e.error));

            recorder.start();

            let currentFrame = 0;

            function renderFrame() {
                if (currentFrame >= totalFrames) {
                    recorder.stop();
                    return;
                }

                const sceneIndex = Math.min(Math.floor(currentFrame / framesPerScene), images.length - 1);
                const frameInScene = currentFrame - (sceneIndex * framesPerScene);
                const sceneProgress = frameInScene / framesPerScene;

                // Clear
                ctx.fillStyle = '#000';
                ctx.fillRect(0, 0, canvasW, canvasH);

                // ── Draw current scene with Ken Burns ──
                drawSceneWithKenBurns(ctx, images[sceneIndex], kenBurns[sceneIndex], sceneProgress, canvasW, canvasH, 1);

                // ── Crossfade transition ──
                if (frameInScene >= framesPerScene - transitionFrames && sceneIndex < images.length - 1) {
                    const transProgress = (frameInScene - (framesPerScene - transitionFrames)) / transitionFrames;
                    const nextIdx = sceneIndex + 1;
                    const eased = easeInOutCubic(transProgress);
                    
                    // Fade out current
                    ctx.fillStyle = `rgba(0, 0, 0, ${eased * 0.5})`;
                    ctx.fillRect(0, 0, canvasW, canvasH);
                    
                    // Draw next scene fading in
                    drawSceneWithKenBurns(ctx, images[nextIdx], kenBurns[nextIdx], 0, canvasW, canvasH, eased);
                }

                // ── Intro fade (first 0.5s) ──
                if (currentFrame < fps * 0.5) {
                    const introAlpha = 1 - (currentFrame / (fps * 0.5));
                    ctx.fillStyle = `rgba(0, 0, 0, ${introAlpha})`;
                    ctx.fillRect(0, 0, canvasW, canvasH);
                }

                // ── Outro fade (last 0.5s) ──
                if (currentFrame > totalFrames - fps * 0.5) {
                    const outroAlpha = 1 - ((totalFrames - currentFrame) / (fps * 0.5));
                    ctx.fillStyle = `rgba(0, 0, 0, ${outroAlpha})`;
                    ctx.fillRect(0, 0, canvasW, canvasH);
                }

                // ── Floating particles ──
                drawParticles(ctx, particles, canvasW, canvasH, currentFrame);

                // ── Cinematic letterbox bars ──
                const barH = canvasH * 0.04;
                ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
                ctx.fillRect(0, 0, canvasW, barH);
                ctx.fillRect(0, canvasH - barH, canvasW, barH);

                // ── Subtle vignette ──
                const vignette = ctx.createRadialGradient(canvasW/2, canvasH/2, canvasW*0.3, canvasW/2, canvasH/2, canvasW*0.75);
                vignette.addColorStop(0, 'rgba(0,0,0,0)');
                vignette.addColorStop(1, 'rgba(0,0,0,0.4)');
                ctx.fillStyle = vignette;
                ctx.fillRect(0, 0, canvasW, canvasH);

                // ── Scene indicator dot ──
                const dotY = canvasH - barH/2;
                for (let d = 0; d < images.length; d++) {
                    ctx.beginPath();
                    ctx.arc(canvasW/2 + (d - images.length/2 + 0.5) * 14, dotY, d === sceneIndex ? 3 : 2, 0, Math.PI * 2);
                    ctx.fillStyle = d === sceneIndex ? '#a855f7' : 'rgba(255,255,255,0.3)';
                    ctx.fill();
                }

                // Update progress
                if (currentFrame % (fps * 2) === 0) {
                    const renderPct = 70 + (currentFrame / totalFrames) * 28;
                    progressFill.style.width = renderPct + '%';
                }

                currentFrame++;
                requestAnimationFrame(renderFrame);
            }

            renderFrame();
        });
    }

    // ── Draw image with Ken Burns pan/zoom ──
    function drawSceneWithKenBurns(ctx, img, kb, progress, cw, ch, alpha) {
        const eased = easeInOutCubic(progress);
        const scale = kb.startScale + (kb.endScale - kb.startScale) * eased;
        const ox = kb.startX + (kb.endX - kb.startX) * eased;
        const oy = kb.startY + (kb.endY - kb.startY) * eased;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(cw / 2 + ox, ch / 2 + oy);
        ctx.scale(scale, scale);

        // Cover-fit the image
        const imgRatio = img.naturalWidth / img.naturalHeight;
        const canvasRatio = cw / ch;
        let drawW, drawH;
        if (imgRatio > canvasRatio) {
            drawH = ch;
            drawW = ch * imgRatio;
        } else {
            drawW = cw;
            drawH = cw / imgRatio;
        }

        ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.restore();
    }

    // ── Floating particles ──
    function drawParticles(ctx, particles, cw, ch, frame) {
        particles.forEach(p => {
            const pulse = Math.sin(frame * 0.05 + p.x * 0.01) * 0.3 + 0.7;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * pulse, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255, ${200 + p.hue}, ${150 + p.hue}, ${p.opacity * pulse})`;
            ctx.fill();

            // Glow
            if (p.size > 1.5) {
                const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 4);
                glow.addColorStop(0, `rgba(168, 85, 247, ${p.opacity * 0.3 * pulse})`);
                glow.addColorStop(1, 'rgba(168, 85, 247, 0)');
                ctx.fillStyle = glow;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size * 4, 0, Math.PI * 2);
                ctx.fill();
            }

            p.x += p.speedX;
            p.y += p.speedY;
            if (p.y < -10) { p.y = ch + 10; p.x = Math.random() * cw; }
            if (p.x < -10) p.x = cw + 10;
            if (p.x > cw + 10) p.x = -10;
        });
    }

    function easeInOutCubic(t) {
        return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    // ====================================
    // CLOSE / RETRY / NEW
    // ====================================
    closeResultBtn.addEventListener('click', resetToTool);
    document.getElementById('btn-retry').addEventListener('click', () => {
        const prompt = promptInput.value.trim();
        if (prompt) startGeneration(prompt);
        else resetToTool();
    });
    document.getElementById('btn-new-generation').addEventListener('click', resetToTool);

    function resetToTool() {
        generationResult.style.display = 'none';
        toolSection.style.display = 'grid';
        videoPlayer.pause();
        videoPlayer.src = '';
        if (currentBlobUrl) { URL.revokeObjectURL(currentBlobUrl); currentBlobUrl = null; }
    }

    // ====================================
    // DOWNLOAD
    // ====================================
    document.getElementById('btn-download').addEventListener('click', () => {
        if (!currentBlobUrl) return;
        const link = document.createElement('a');
        link.href = currentBlobUrl;
        link.download = `veo3-ai-movie-${Date.now()}.webm`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    });

    // ====================================
    // TABS
    // ====================================
    document.querySelectorAll('.tab').forEach(tab => {
        tab.addEventListener('click', () => {
            const t = tab.dataset.tab;
            document.querySelectorAll('.tab').forEach(x => x.classList.remove('active'));
            tab.classList.add('active');
            document.querySelectorAll('.tab-content').forEach(c => {
                c.classList.remove('active');
                if (c.dataset.tabContent === t) c.classList.add('active');
            });
        });
    });

    // ====================================
    // FAQ
    // ====================================
    document.querySelectorAll('.faq-item').forEach(item => {
        item.querySelector('.faq-question').addEventListener('click', () => {
            const open = item.classList.contains('open');
            document.querySelectorAll('.faq-item').forEach(i => i.classList.remove('open'));
            if (!open) item.classList.add('open');
        });
    });

    // ====================================
    // CAROUSEL
    // ====================================
    const carouselItems = document.querySelectorAll('.carousel-item');
    let currentSlide = 1;
    const updateCarousel = () => carouselItems.forEach((it, i) => it.classList.toggle('active', i === currentSlide));
    document.getElementById('carousel-prev').addEventListener('click', () => { currentSlide = (currentSlide - 1 + carouselItems.length) % carouselItems.length; updateCarousel(); });
    document.getElementById('carousel-next').addEventListener('click', () => { currentSlide = (currentSlide + 1) % carouselItems.length; updateCarousel(); });
    setInterval(() => { currentSlide = (currentSlide + 1) % carouselItems.length; updateCarousel(); }, 5000);

    // ====================================
    // SIDEBAR
    // ====================================
    document.getElementById('sidebar-toggle').addEventListener('click', () => {
        const sb = document.getElementById('sidebar');
        const mc = document.getElementById('main-content');
        sb.classList.toggle('collapsed');
        sb.style.transform = sb.classList.contains('collapsed') ? 'translateX(-100%)' : '';
        mc.style.marginLeft = sb.classList.contains('collapsed') ? '0' : '';
    });

    // ====================================
    // CTA / NAV
    // ====================================
    document.getElementById('btn-cta').addEventListener('click', () => { window.scrollTo({ top: 0, behavior: 'smooth' }); setTimeout(() => promptInput.focus(), 500); });
    document.getElementById('btn-start').addEventListener('click', () => { window.scrollTo({ top: 0, behavior: 'smooth' }); setTimeout(() => promptInput.focus(), 500); });
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', (e) => { e.preventDefault(); document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active')); item.classList.add('active'); });
    });

    // ====================================
    // SCROLL ANIMATIONS
    // ====================================
    const animEls = document.querySelectorAll('.allinone-section, .visualize-section, .empowering-section, .howto-section, .faq-section, .cta-section, .step-card, .model-logo-card, .faq-item');
    animEls.forEach(el => el.classList.add('animate-in'));
    const obs = new IntersectionObserver(entries => entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('visible'); }), { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });
    animEls.forEach(el => obs.observe(el));

    // ====================================
    // SAVE API KEY
    // ====================================
    const savedKey = localStorage.getItem('veo3_api_key');
    if (savedKey) apiKeyInput.value = savedKey;
    apiKeyInput.addEventListener('change', () => {
        const k = apiKeyInput.value.trim();
        k ? localStorage.setItem('veo3_api_key', k) : localStorage.removeItem('veo3_api_key');
    });

    console.log('[Veo3 AI Clone] 🎬 Animated Movie Generator ready!');
    console.log('[Veo3 AI Clone] Uses free Pollinations.ai image API → renders animated video');
});
