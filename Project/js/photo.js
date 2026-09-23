// js/photo.js
// Отвечает за интерактивность при просмотре ОДНОЙ фотографии
// (полный экран, скачивание, обработка ошибок, клавиатурная навигация)

document.addEventListener('DOMContentLoaded', function() {
    const photoImage = document.getElementById('photoImage');
    const fullscreenBtn = document.getElementById('fullscreenBtn');
    const downloadBtn = document.querySelector('.action-button.download');
    const loadingSpinner = document.querySelector('.spinner');
    const loadingText = document.querySelector('.loading-gallery');

    // 1. Отслеживание состояния загрузки изображения
    if (photoImage) {
        // Если изображение уже закешировано браузером
        if (photoImage.complete && photoImage.naturalHeight !== 0) {
            hideLoadingState();
        } else {
            photoImage.onload = function() {
                hideLoadingState();
            };
            photoImage.onerror = function() {
                hideLoadingState();
                showImageError('Не удалось загрузить изображение. Проверьте путь в папке /Doc/photos/');
            };
        }
    }

    // 2. Полноэкранный режим
    if (fullscreenBtn) {
        fullscreenBtn.addEventListener('click', function() {
            if (!photoImage) return;
            
            if (document.fullscreenElement) {
                document.exitFullscreen();
                this.innerHTML = '⛶ Полный экран';
            } else {
                if (photoImage.requestFullscreen) photoImage.requestFullscreen();
                else if (photoImage.webkitRequestFullscreen) photoImage.webkitRequestFullscreen();
                else if (photoImage.msRequestFullscreen) photoImage.msRequestFullscreen();
                this.innerHTML = '⛶ Выйти из полного экрана';
            }
        });

        // Обновляем текст кнопки при изменении состояния fullscreen (Esc или системные клавиши)
        document.addEventListener('fullscreenchange', () => {
            const isFullscreen = !!document.fullscreenElement;
            fullscreenBtn.innerHTML = isFullscreen ? '⛶ Выйти из полного экрана' : '⛶ Полный экран';
        });
    }

    // 3. Улучшенное скачивание (с fallback для старых браузеров)
    if (downloadBtn) {
        downloadBtn.addEventListener('click', function(e) {
            // Если ссылка уже имеет атрибут download, браузер справится сам.
            // Добавляем JS-fallback только если атрибут игнорируется (CORS или blob)
            if (!this.getAttribute('download') && photoImage) {
                e.preventDefault();
                const src = photoImage.src;
                const filename = src.split('/').pop();
                
                fetch(src)
                    .then(res => res.blob())
                    .then(blob => {
                        const url = window.URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = filename;
                        document.body.appendChild(a);
                        a.click();
                        window.URL.revokeObjectURL(url);
                        document.body.removeChild(a);
                        showMessage('Файл успешно скачан', 'success');
                    })
                    .catch(() => showMessage('Ошибка при скачивании', 'error'));
            }
        });
    }

    // 4. Клавиатурная навигация
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' && document.fullscreenElement) {
            document.exitFullscreen();
        }
    });
});

// ==================== ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ====================

function hideLoadingState() {
    if (loadingSpinner) loadingSpinner.style.display = 'none';
    if (loadingText) loadingText.style.display = 'none';
}

function showImageError(message) {
    const errorContainer = document.getElementById('photoError');
    if (errorContainer) {
        errorContainer.style.display = 'flex';
        errorContainer.innerHTML = `
            <div style="text-align: center; color: #dc2626; font-weight: 500;">
                ⚠️ ${message}
            </div>`;
    }
}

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
if (!document.getElementById('photo-js-anim')) {
    const style = document.createElement('style');
    style.id = 'photo-js-anim';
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