// js/document.js
// Отвечает за легкую клиентскую интерактивность на странице просмотра документа.
// Все данные (метаданные, список персон) уже отрендерены на сервере через document.php.

document.addEventListener('DOMContentLoaded', function() {
    console.log('Страница документа загружена. Данные уже отрендерены через PHP.');

    // 1. Плавная прокрутка для всех якорных ссылок на странице
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const targetId = this.getAttribute('href');
            if (targetId === '#') return;
            
            const targetElement = document.querySelector(targetId);
            if (targetElement) {
                targetElement.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }
        });
    });

    // 2. Улучшение UX при скачивании документа
    const downloadButtons = document.querySelectorAll('.download-button');
    downloadButtons.forEach(btn => {
        btn.addEventListener('click', function() {
            // Добавляем визуальный фидбек при клике
            const originalText = this.innerHTML;
            this.innerHTML = '⏳ Подготовка...';
            this.style.opacity = '0.7';
            
            setTimeout(() => {
                this.innerHTML = originalText;
                this.style.opacity = '1';
                showMessage('Скачивание началось', 'success');
            }, 500);
        });
    });

    // 3. Подсветка карточки персоны при наведении (дополнительный визуальный эффект)
    const personCards = document.querySelectorAll('.person-card');
    personCards.forEach(card => {
        card.addEventListener('mouseenter', function() {
            this.style.transform = 'translateY(-4px)';
        });
        card.addEventListener('mouseleave', function() {
            this.style.transform = 'translateY(0)';
        });
    });
});

// ==================== ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ====================

function showMessage(text, type) {
    const msg = document.createElement('div');
    msg.textContent = text;
    const colors = {
        success: { bg: '#d4edda', color: '#155724', border: '#c3e6cb' },
        error: { bg: '#f8d7da', color: '#721c24', border: '#f5c6cb' },
        info: { bg: '#d1ecf1', color: '#0c5460', border: '#bee5eb' }
    };
    const c = colors[type] || colors.info;
    msg.style.cssText = `
        position: fixed; top: 20px; right: 20px; padding: 12px 24px; 
        border-radius: 8px; z-index: 10000; background: ${c.bg}; color: ${c.color}; 
        border: 1px solid ${c.border}; box-shadow: 0 4px 12px rgba(0,0,0,0.15); 
        animation: fadeInOut 3s ease-in-out forwards;
    `;
    document.body.appendChild(msg);
    setTimeout(() => { if (msg.parentElement) msg.remove(); }, 3000);
}

// Добавляем стили анимации, если их еще нет в DOM
if (!document.getElementById('doc-js-anim')) {
    const style = document.createElement('style');
    style.id = 'doc-js-anim';
    style.textContent = `
        @keyframes fadeInOut { 
            0% { opacity: 0; transform: translateY(-20px); } 
            10% { opacity: 1; transform: translateY(0); } 
            90% { opacity: 1; transform: translateY(0); } 
            100% { opacity: 0; transform: translateY(-20px); } 
        }
    `;
    document.head.appendChild(style);
}