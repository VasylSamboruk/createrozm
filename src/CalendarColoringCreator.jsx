import { useEffect, useRef, useState } from 'react';
import { Download, FileUp, LoaderCircle, Send, Sparkles } from 'lucide-react';
import { generateColoringImage } from './utils/generateColoringImage';

const MONTHS = [
  ['Січень', 'IMG_1114 (2).PNG'],
  ['Лютий', 'IMG_1115 (2).PNG'],
  ['Березень', 'IMG_1116 (2).PNG'],
  ['Квітень', 'IMG_1117.PNG'],
  ['Травень', 'IMG_1118.PNG'],
  ['Червень', 'IMG_1119.PNG'],
  ['Липень', 'IMG_1120.PNG'],
  ['Серпень', 'IMG_1121.PNG'],
  ['Вересень', 'IMG_1122.PNG'],
  ['Жовтень', 'IMG_1123.PNG'],
  ['Листопад', 'IMG_1124.PNG'],
  ['Грудень', 'IMG_1125.PNG']
];

const PHOTO_AREA = { x: 0.055, y: 0.045, width: 0.89, height: 0.42 };

const loadImage = (src) => new Promise((resolve, reject) => {
  const image = new window.Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error('Не вдалося завантажити зображення.'));
  image.src = src;
});

const createMonthPage = async (month, imageUrl) => {
  const [templateImage, coloringImage] = await Promise.all([
    loadImage(month.templateUrl),
    loadImage(imageUrl)
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = templateImage.naturalWidth;
  canvas.height = templateImage.naturalHeight;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Не вдалося зібрати сторінку календаря.');

  const area = {
    x: canvas.width * PHOTO_AREA.x,
    y: canvas.height * PHOTO_AREA.y,
    width: canvas.width * PHOTO_AREA.width,
    height: canvas.height * PHOTO_AREA.height
  };
  const scale = Math.min(
    area.width / coloringImage.width,
    area.height / coloringImage.height
  ) * month.zoom;
  const drawWidth = coloringImage.width * scale;
  const drawHeight = coloringImage.height * scale;
  const x = area.x + (area.width - drawWidth) / 2 + (month.offset.x / 100) * area.width;
  const y = area.y + (area.height - drawHeight) / 2 + (month.offset.y / 100) * area.height;

  context.save();
  context.beginPath();
  context.rect(area.x, area.y, area.width, area.height);
  context.clip();
  context.fillStyle = '#fff';
  context.fillRect(area.x, area.y, area.width, area.height);
  context.drawImage(coloringImage, x, y, drawWidth, drawHeight);
  context.restore();
  context.drawImage(templateImage, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Не вдалося зберегти сторінку календаря.'));
    }, 'image/png');
  });
};

const makeMonth = ([name, templateName], index) => ({
  name,
  index,
  templateName,
  templateUrl: `/calendar-rozm/${encodeURIComponent(templateName)}`,
  file: null,
  originalUrl: '',
  lineArtUrl: '',
  pageUrl: '',
  zoom: 1,
  offset: { x: 0, y: 0 },
  status: 'empty',
  error: ''
});

export default function CalendarColoringCreator({ onBack, onSendToSheets }) {
  const [months, setMonths] = useState(() => MONTHS.map(makeMonth));
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState('');
  const monthsRef = useRef(months);
  const dragRef = useRef(null);
  const stageRefs = useRef([]);
  const transferredRef = useRef(false);

  useEffect(() => {
    monthsRef.current = months;
  }, [months]);

  useEffect(() => () => {
    monthsRef.current.forEach((month) => {
      if (month.originalUrl) URL.revokeObjectURL(month.originalUrl);
      if (month.pageUrl && !transferredRef.current) URL.revokeObjectURL(month.pageUrl);
    });
  }, []);

  const updateMonth = (index, changes) => {
    setMonths((current) => current.map((month) => (
      month.index === index ? { ...month, ...changes } : month
    )));
  };

  const uploadMonthPhoto = (index, event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const month = monthsRef.current[index];
    if (month.originalUrl) URL.revokeObjectURL(month.originalUrl);
    if (month.pageUrl) URL.revokeObjectURL(month.pageUrl);
    updateMonth(index, {
      file,
      originalUrl: URL.createObjectURL(file),
      lineArtUrl: '',
      pageUrl: '',
      zoom: 1,
      offset: { x: 0, y: 0 },
      status: 'pending',
      error: ''
    });
    setError('');
    event.target.value = '';
  };

  const recomposeMonth = async (index) => {
    const month = monthsRef.current[index];
    if (!month.lineArtUrl) return;
    updateMonth(index, { status: 'layout', error: '' });
    try {
      const blob = await createMonthPage(month, month.lineArtUrl);
      const pageUrl = URL.createObjectURL(blob);
      const previousUrl = monthsRef.current[index].pageUrl;
      if (previousUrl) URL.revokeObjectURL(previousUrl);
      updateMonth(index, { pageUrl, status: 'completed', error: '' });
    } catch (composeError) {
      updateMonth(index, { status: 'error', error: composeError.message || 'Не вдалося зібрати сторінку.' });
    }
  };

  const processMonth = async (index) => {
    const month = monthsRef.current[index];
    if (!month.file) {
      updateMonth(index, { status: 'error', error: `Додайте фото для місяця «${month.name}».` });
      return;
    }
    if (month.lineArtUrl) {
      await recomposeMonth(index);
      return;
    }

    updateMonth(index, { status: 'processing', error: '' });
    try {
      const result = await generateColoringImage({
        file: month.file,
        calendarMode: true,
        lineWidth: 'medium',
        style: 'children'
      });
      const blob = await createMonthPage(month, result.image);
      const pageUrl = URL.createObjectURL(blob);
      const previousUrl = monthsRef.current[index].pageUrl;
      if (previousUrl) URL.revokeObjectURL(previousUrl);
      updateMonth(index, {
        lineArtUrl: result.image,
        pageUrl,
        status: 'completed',
        error: ''
      });
    } catch (processError) {
      updateMonth(index, {
        status: 'error',
        error: processError.message || 'Не вдалося створити контур.'
      });
    }
  };

  const generateOne = async (index) => {
    if (isBusy) return;
    setError('');
    setIsBusy(true);
    try {
      await processMonth(index);
    } finally {
      setIsBusy(false);
    }
  };

  const generateAll = async () => {
    if (months.some((month) => !month.file)) {
      setError('Завантажте окреме фото для кожного з 12 місяців.');
      return;
    }
    const pending = months.filter((month) => !month.pageUrl || month.status !== 'completed');
    const aiCount = pending.filter((month) => !month.lineArtUrl).length;
    if (!pending.length || isBusy) return;
    if (aiCount && !window.confirm(`Буде створено ${aiCount} AI-зображень. Кожне фото — окремий запит, який може мати вартість. Продовжити?`)) return;

    setError('');
    setIsBusy(true);
    try {
      for (const month of pending) {
        await processMonth(month.index);
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handlePointerDown = (event, index) => {
    const month = monthsRef.current[index];
    if (!month.originalUrl) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { index, pointerId: event.pointerId, x: event.clientX, y: event.clientY };
    if (month.pageUrl) URL.revokeObjectURL(month.pageUrl);
    if (month.lineArtUrl) updateMonth(index, { pageUrl: '', status: 'layout' });
  };

  const handlePointerMove = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const bounds = stageRefs.current[drag.index]?.getBoundingClientRect();
    if (!bounds?.width || !bounds?.height) return;
    const deltaX = ((event.clientX - drag.x) / (bounds.width * PHOTO_AREA.width)) * 100;
    const deltaY = ((event.clientY - drag.y) / (bounds.height * PHOTO_AREA.height)) * 100;
    setMonths((current) => current.map((month) => month.index === drag.index
      ? { ...month, offset: { x: month.offset.x + deltaX, y: month.offset.y + deltaY } }
      : month));
    dragRef.current = { ...drag, x: event.clientX, y: event.clientY };
  };

  const finishDrag = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (monthsRef.current[drag.index].lineArtUrl) {
      window.requestAnimationFrame(() => recomposeMonth(drag.index));
    }
  };

  const changeZoom = (index, value) => {
    const month = monthsRef.current[index];
    if (month.pageUrl) URL.revokeObjectURL(month.pageUrl);
    updateMonth(index, {
      zoom: value,
      pageUrl: '',
      status: month.lineArtUrl ? 'layout' : month.status
    });
  };

  const finishZoom = (index) => {
    if (monthsRef.current[index].lineArtUrl) {
      window.requestAnimationFrame(() => recomposeMonth(index));
    }
  };

  const downloadMonth = (month) => {
    const link = document.createElement('a');
    link.href = month.pageUrl;
    link.download = `${month.name}-2027.png`;
    link.click();
  };

  const allReady = months.every((month) => month.status === 'completed' && month.pageUrl);

  const sendToPdf = () => {
    if (!allReady) {
      setError('Спочатку створіть контури та всі 12 сторінок календаря.');
      return;
    }
    onSendToSheets(months.map((month) => ({
      kind: 'calendar-sheet',
      name: `${month.name}-2027.png`,
      src: month.pageUrl,
      format: 'PNG'
    })));
    transferredRef.current = true;
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-gradient-to-br from-slate-100 to-slate-200">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/40 bg-white/70 px-6 py-3 shadow-sm backdrop-blur-xl">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Календар-розмальовка на 12 місяців</h1>
          <p className="text-xs text-slate-500">Готові шаблони 2027 · фото → AI-контур → сторінки для друку</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={generateAll} disabled={isBusy} className="flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-700 disabled:opacity-50">
            {isBusy ? <LoaderCircle size={16} className="animate-spin" /> : <Sparkles size={16} />}
            Створити контури 12 фото
          </button>
          <button type="button" onClick={sendToPdf} disabled={!allReady || isBusy} className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50">
            <Send size={16} /> Передати 12 сторінок у PDF
          </button>
          <button type="button" onClick={onBack} className="rounded-lg bg-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-300">← Назад</button>
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-auto p-5 md:p-8">
        <div className="mx-auto max-w-7xl">
          <div className="mb-5 rounded-2xl border border-white bg-white/80 p-4 text-sm leading-6 text-slate-600 shadow-sm">
            Для кожного місяця є окремий готовий шаблон із правильними датами 2027. Додайте фото людини — AI перетворить саме це фото на контури, а програма помістить їх у прозорий виріз шаблону. Перетягніть фото у вікні та змініть масштаб за потреби. Обробка 12 фото створює до 12 окремих AI-запитів.
          </div>
          {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {months.map((month) => {
              const previewPhoto = month.lineArtUrl || month.originalUrl;
              return (
                <section key={month.index} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <header className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <h2 className="font-semibold text-slate-800">{month.name} 2027</h2>
                    <span className={`text-xs font-medium ${month.status === 'completed' ? 'text-emerald-700' : month.status === 'error' ? 'text-red-600' : 'text-slate-500'}`}>
                      {month.status === 'completed' ? 'Готово' : month.status === 'processing' ? 'AI обробляє…' : month.status === 'layout' ? 'Оновлюємо макет…' : month.status === 'error' ? 'Помилка' : month.file ? 'Фото додано' : 'Очікує фото'}
                    </span>
                  </header>
                  <div
                    ref={(element) => { stageRefs.current[month.index] = element; }}
                    className={`relative mx-auto w-full max-w-[280px] touch-none overflow-hidden bg-slate-100 ${previewPhoto ? 'cursor-grab active:cursor-grabbing' : ''}`}
                    style={{ aspectRatio: '1055 / 1491' }}
                    onPointerDown={(event) => handlePointerDown(event, month.index)}
                    onPointerMove={handlePointerMove}
                    onPointerUp={finishDrag}
                    onPointerCancel={finishDrag}
                  >
                    {previewPhoto && (
                      <div
                        className="pointer-events-none absolute overflow-hidden bg-white"
                        style={{
                          left: `${PHOTO_AREA.x * 100}%`,
                          top: `${PHOTO_AREA.y * 100}%`,
                          width: `${PHOTO_AREA.width * 100}%`,
                          height: `${PHOTO_AREA.height * 100}%`
                        }}
                      >
                        <img
                          src={previewPhoto}
                          alt={`Фото у шаблоні: ${month.name}`}
                          draggable="false"
                          className="absolute inset-0 h-full w-full select-none object-contain"
                          style={{
                            transform: `translate(${month.offset.x}%, ${month.offset.y}%) scale(${month.zoom})`
                          }}
                        />
                      </div>
                    )}
                    <img src={month.templateUrl} alt={`Шаблон: ${month.name}`} draggable="false" className="pointer-events-none absolute inset-0 h-full w-full select-none object-fill" />
                  </div>
                  <div className="space-y-3 p-3">
                    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-200">
                      <FileUp size={14} /> {month.file ? 'Замінити фото' : 'Додати фото людини'}
                      <input type="file" accept="image/*" onChange={(event) => uploadMonthPhoto(month.index, event)} className="hidden" />
                    </label>
                    {month.file && (
                      <>
                        <label className="flex items-center justify-between gap-2 text-xs text-slate-500">
                          <span>Масштаб фото</span>
                          <input
                            type="range"
                            min="0.5"
                            max="2.5"
                            step="0.01"
                            value={month.zoom}
                            onChange={(event) => changeZoom(month.index, Number(event.target.value))}
                            onPointerUp={() => finishZoom(month.index)}
                            onBlur={() => finishZoom(month.index)}
                            className="w-32 accent-violet-600"
                            aria-label={`Масштаб фото для ${month.name}`}
                          />
                        </label>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => generateOne(month.index)}
                            disabled={isBusy || month.status === 'processing' || month.status === 'completed'}
                            className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-violet-50 px-3 py-2 text-xs font-medium text-violet-700 hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {month.status === 'processing' ? <LoaderCircle size={14} className="animate-spin" /> : <Sparkles size={14} />}
                            {month.status === 'error' ? 'Спробувати ще' : month.status === 'completed' ? 'Контур готовий' : 'Створити контур'}
                          </button>
                          {month.pageUrl && (
                            <button type="button" onClick={() => downloadMonth(month)} aria-label={`Завантажити сторінку ${month.name}`} className="rounded-lg p-2 text-emerald-700 hover:bg-emerald-50">
                              <Download size={16} />
                            </button>
                          )}
                        </div>
                      </>
                    )}
                    {month.error && <p role="alert" className="text-xs text-red-600">{month.error}</p>}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}
