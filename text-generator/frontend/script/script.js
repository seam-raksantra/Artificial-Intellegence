/**
 * GenZ Text - Main Script
 * Handles navigation, scroll animations, AI background, and the typing effect.
 */
document.addEventListener('DOMContentLoaded', () => {
    
    // ==========================================================
    // 1. Template Category Tab Switching Logic
    // Toggles the 'active' class on category buttons.
    // ==========================================================
    const categoryBtns = document.querySelectorAll('.category-btn');
    
    categoryBtns.forEach(button => {
        button.addEventListener('click', function() {
            // Remove 'active' from all buttons in the list
            categoryBtns.forEach(btn => btn.classList.remove('active'));
            // Add 'active' to the clicked button
            this.classList.add('active');
            
            // NOTE: Add logic here for filtering the template cards if needed.
        });
    });

    // ==========================================================
    // 2. Scroll Reveal Animations (Intersection Observer)
    // Applies 'is-visible' class when elements enter the viewport.
    // ==========================================================
    const elementsToAnimate = document.querySelectorAll('.fade-in-element');
    
    const intersectionCallback = (entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('is-visible');
                // Stop observing once the element is visible
                observer.unobserve(entry.target);
            }
        });
    };

    const observer = new IntersectionObserver(intersectionCallback, {
        threshold: 0.1,
        rootMargin: '0px 0px -10% 0px' 
    });

    elementsToAnimate.forEach((element, index) => {
        const parentGrid = element.closest('.templates-grid, .features-grid, .steps-container');
        
        // Complex logic to handle staggered grid animations:
        if (parentGrid && !element.classList.contains('large-card') && !element.closest('.steps-container')) {
            element.style.animationDelay = `${index * 0.1}s`;
        } else if (element.style.getPropertyValue('--animation-delay') === '') {
            element.style.animationDelay = '0s';
        }
        
        observer.observe(element);
    });

    // ==========================================================
    // 3. Canvas Neural Network Grid Animation (AI Background)
    // Replaces the old particle system with a sparser, pulsing network.
    // ==========================================================
    const canvas = document.getElementById('hero-background');
    
    if (canvas) {
        const ctx = canvas.getContext('2d');
        let particles = [];
        const PARTICLE_COUNT = 55; // Sparser network
        const MAX_LINE_DISTANCE = 180; // Longer range for more connections
        
        // Utility to safely retrieve CSS variables (colors)
        const getCssVar = (name, fallback) => {
            return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
        };

        // Using new AI-themed color variables
        const nodeColor = getCssVar('--ai-node-color', 'rgba(0, 255, 255, 0.9)'); 
        const lineColor = getCssVar('--ai-line-color', 'rgba(0, 150, 255, 0.4)'); 

        /** Handles resizing the canvas to fit the window */
        const resizeCanvas = () => {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
            initParticles();
        };

        /** Class representing a single network node */
        class Node {
            constructor() {
                this.x = Math.random() * canvas.width;
                this.y = Math.random() * canvas.height;
                this.size = Math.random() * 1.5 + 1;
                this.speedX = (Math.random() - 0.5) * 0.2; // Slow movement
                this.speedY = (Math.random() - 0.5) * 0.2;
                this.pulse = Math.random() * Math.PI * 2;
            }

            update() {
                this.x += this.speedX;
                this.y += this.speedY;
                this.pulse += 0.05;

                // Handle borders (reverse direction)
                if (this.x > canvas.width || this.x < 0) this.speedX *= -1;
                if (this.y > canvas.height || this.y < 0) this.speedY *= -1;
            }

            draw() {
                ctx.fillStyle = nodeColor;
                ctx.beginPath();
                // Subtle pulsing effect on size
                const dynamicSize = this.size + Math.sin(this.pulse) * 0.5; 
                ctx.arc(this.x, this.y, dynamicSize, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        /** Initializes the array of nodes */
        const initParticles = () => {
            particles = [];
            for (let i = 0; i < PARTICLE_COUNT; i++) {
                particles.push(new Node());
            }
        };

        /** Draws connecting lines (synapses) between close nodes */
        const connect = () => {
            for (let a = 0; a < particles.length; a++) {
                for (let b = a; b < particles.length; b++) {
                    const dx = particles[a].x - particles[b].x;
                    const dy = particles[a].y - particles[b].y;
                    const distance = Math.sqrt(dx * dx + dy * dy);

                    if (distance < MAX_LINE_DISTANCE) {
                        const opacity = 1 - (distance / MAX_LINE_DISTANCE); 
                        
                        // Replace alpha value in RGBA color string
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

        /** The main animation loop */
        const animate = () => {
            // Use a slight fade effect instead of clearRect for a subtle trail (like glowing data)
            ctx.fillStyle = 'rgba(0, 0, 0, 0.1)'; 
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            particles.forEach(p => {
                p.update();
                p.draw();
            });

            connect();

            requestAnimationFrame(animate);
        };

        // --- Execution ---
        window.addEventListener('resize', resizeCanvas);
        resizeCanvas();
        animate();
    }

    // ==========================================================
    // 4. Typing Text Effect
    // Animates the text "Generate Perfect Content In Seconds, Not Hours"
    // ==========================================================
    const heroH1 = document.querySelector('.hero h1.typing-target'); // Ensure you target the correct class
    
    if (heroH1) {
        const fullText = "Generate Perfect Content In Seconds, Not Hours"; 
        const textToType = fullText.replace(/<br>/g, ' '); 
        // Use a default delay if the CSS variable is not set
        const delay = parseFloat(heroH1.style.getPropertyValue('--animation-delay')) * 1000 || 500; 
        const typingSpeed = 70; // Typing speed in milliseconds

        heroH1.innerHTML = ''; // Start empty

        setTimeout(() => {
            let i = 0;
            function type() {
                if (i < textToType.length) {
                    let char = textToType.charAt(i);
                    // Insert <br> tags back at the desired position after "Content"
                    if (i === 24) { 
                        heroH1.innerHTML += '<br>';
                    }
                    heroH1.innerHTML += char;
                    i++;
                    setTimeout(type, typingSpeed);
                }
            }
            type();
        }, delay);
    }
});