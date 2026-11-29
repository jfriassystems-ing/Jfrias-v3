// home.js - Funcionalidades específicas de la página de inicio

document.addEventListener('DOMContentLoaded', () => {
    // Animación de entrada para las tarjetas tech
    const techCards = document.querySelectorAll('.tech-card');
    techCards.forEach((card, index) => {
        card.style.opacity = '0';
        card.style.transform = 'translateY(20px)';
        setTimeout(() => {
            card.style.transition = 'all 0.5s ease';
            card.style.opacity = '1';
            card.style.transform = 'translateY(0)';
        }, index * 100);
    });
    
    console.log('Home page loaded');
});