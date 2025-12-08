        document.addEventListener('DOMContentLoaded', function() {
            
            // ==========================================================
            // 1. Scroll Reveal Animations (Intersection Observer)
            // ==========================================================
            const elementsToAnimate = document.querySelectorAll('.fade-in-element');

            const observer = new IntersectionObserver(entries => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('is-visible');
                        observer.unobserve(entry.target);
                    }
                });
            }, {
                rootMargin: '0px 0px -10% 0px', 
                threshold: 0.1 
            });

            elementsToAnimate.forEach((element) => {
                const parentGrid = element.closest('.values-grid, .team-grid, .timeline-container');
                if (parentGrid) {
                    const siblings = Array.from(element.parentNode.children).filter(el => el.classList.contains('fade-in-element'));
                    const siblingIndex = siblings.indexOf(element);

                    if (siblingIndex !== -1) {
                        // Staggered delay for grid/list items
                        element.style.animationDelay = `${siblingIndex * 0.15}s`;
                    }
                } else if (element.style.getPropertyValue('--animation-delay') === '') {
                    // Apply default '0s' if no specific delay is set
                    element.style.animationDelay = '0s';
                }
                observer.observe(element);
            });


            // ==========================================================
            // 2. Canvas Neural Network Grid Animation (AI Background)
            // ==========================================================
            const canvas = document.getElementById('about-hero-background');

            if (canvas) {
                const ctx = canvas.getContext('2d');
                let particles = [];
                const PARTICLE_COUNT = 60; // Slightly more particles for the "About" page
                const MAX_LINE_DISTANCE = 160; 
                
                const getCssVar = (name, fallback) => {
                    return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
                };

                // Use placeholder colors if CSS variables are not defined
                const nodeColor = getCssVar('--ai-node-color', 'rgba(0, 255, 255, 0.9)'); 
                const lineColor = getCssVar('--ai-line-color', 'rgba(0, 150, 255, 0.4)'); 

                const resizeCanvas = () => {
                    canvas.width = window.innerWidth;
                    // Note: Use the height of the parent wrapper for accuracy, or just the window height.
                    canvas.height = canvas.parentElement.offsetHeight; 
                    initParticles();
                };

                class Node {
                    constructor() {
                        this.x = Math.random() * canvas.width;
                        this.y = Math.random() * canvas.height;
                        this.size = Math.random() * 1.5 + 1;
                        this.speedX = (Math.random() - 0.5) * 0.2; 
                        this.speedY = (Math.random() - 0.5) * 0.2;
                        this.pulse = Math.random() * Math.PI * 2; 
                    }

                    update() {
                        this.x += this.speedX;
                        this.y += this.speedY;
                        this.pulse += 0.05;

                        // Reverse direction at borders
                        if (this.x > canvas.width || this.x < 0) this.speedX *= -1;
                        if (this.y > canvas.height || this.y < 0) this.speedY *= -1;
                    }

                    draw() {
                        ctx.fillStyle = nodeColor;
                        ctx.beginPath();
                        const dynamicSize = this.size + Math.sin(this.pulse) * 0.5; 
                        ctx.arc(this.x, this.y, dynamicSize, 0, Math.PI * 2);
                        ctx.fill();
                    }
                }

                const initParticles = () => {
                    particles = [];
                    for (let i = 0; i < PARTICLE_COUNT; i++) {
                        particles.push(new Node());
                    }
                };

                const connect = () => {
                    for (let a = 0; a < particles.length; a++) {
                        for (let b = a; b < particles.length; b++) {
                            const dx = particles[a].x - particles[b].x;
                            const dy = particles[a].y - particles[b].y;
                            const distance = Math.sqrt(dx * dx + dy * dy);

                            if (distance < MAX_LINE_DISTANCE) {
                                const opacity = 1 - (distance / MAX_LINE_DISTANCE); 
                                ctx.strokeStyle = lineColor.replace(/[^,]+(?=\))/, opacity.toFixed(2)); 
                                ctx.lineWidth = 0.8;
                                ctx.beginPath();
                                ctx.moveTo(particles[a].x, particles[a].y);
                                ctx.lineTo(particles[b].x, particles[b].y);
                                ctx.stroke();
                            }
                        }
                    }
                };

                const animate = () => {
                    // Subtle background trail
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.1)'; 
                    ctx.fillRect(0, 0, canvas.width, canvas.height);

                    particles.forEach(p => {
                        p.update();
                        p.draw();
                    });

                    connect();
                    requestAnimationFrame(animate);
                };

                // Add a listener to resize the canvas when the window size changes
                window.addEventListener('resize', resizeCanvas);
                // The canvas must be styled to be full-width/height of its parent wrapper in CSS
                resizeCanvas();
                animate();
            }


            // ==========================================================
            // 3. Typing Text Effect for About Us Headline
            // ==========================================================
            const aboutH1 = document.querySelector('.about-hero-section .typing-target');
            
            if (aboutH1) {
                const fullText = "Empowering the World to Write Better, Faster."; 
                const textToType = fullText; 
                const delay = parseFloat(aboutH1.style.getPropertyValue('--animation-delay')) * 1000 || 500; 
                const typingSpeed = 70; // Typing speed in milliseconds

                aboutH1.innerHTML = ''; // Clear content to start typing

                setTimeout(() => {
                    let i = 0;
                    function type() {
                        if (i < textToType.length) {
                            let char = textToType.charAt(i);
                            // No explicit line break needed for this phrase, but you can add one here if desired:
                            // if (i === 30) { aboutH1.innerHTML += '<br>'; }
                            aboutH1.innerHTML += char;
                            i++;
                            setTimeout(type, typingSpeed);
                        }
                    }
                    type();
                }, delay);
            }
        });