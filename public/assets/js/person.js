// js/person.js
// В новой PHP-архитектуре вся загрузка данных, слияние JSON и GEDCOM,
// а также рендеринг HTML выполняются на сервере (person.php).
// Этот файл отвечает только за легкую клиентскую интерактивность.

document.addEventListener('DOMContentLoaded', function() {
    console.log('Страница персоны загружена. Данные уже отрендерены через PHP.');

    // 1. Увеличение главного фото при клике (простой Lightbox)
    const mainPhoto = document.querySelector('.main-photo');
    if (mainPhoto) {
        mainPhoto.style.cursor = 'zoom-in';
        mainPhoto.addEventListener('click', function() {
            const modal = document.createElement('div');
            modal.style.cssText = `
                position: fixed; top: 0; left: 0; width: 100%; height: 100%;
                background: rgba(0, 0, 0, 0.9); z-index: 9999;
                display: flex; align-items: center; justify-content: center;
                cursor: zoom-out; opacity: 0; transition: opacity 0.3s ease;
            `;
            
            const img = document.createElement('img');
            img.src = this.src;
            img.alt = this.alt;
            img.style.cssText = 'max-width: 90%; max-height: 90%; border-radius: 8px; transform: scale(0.9); transition: transform 0.3s ease;';
            
            modal.appendChild(img);
            document.body.appendChild(modal);

            // Анимация появления
            requestAnimationFrame(() => {
                modal.style.opacity = '1';
                img.style.transform = 'scale(1)';
            });

            // Закрытие по клику
            modal.addEventListener('click', () => {
                modal.style.opacity = '0';
                img.style.transform = 'scale(0.9)';
                setTimeout(() => {
                    if (document.body.contains(modal)) {
                        document.body.removeChild(modal);
                    }
                }, 300);
            });
        });
    }

    // 2. Плавная прокрутка к якорям (если в будущем добавятся вкладки внутри карточки)
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                target.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }
        });
    });
});