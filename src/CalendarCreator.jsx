import { useEffect, useRef, useState } from 'react';
import { CalendarDays, Download, FileUp, ImagePlus, Move, Send, Trash2 } from 'lucide-react';

const BUILT_IN_TEMPLATE_FILES = ['01.png', '02.png', '03.png', '04.png', '05.png', '06.png'];
const NAME_PRESETS = [
  { id: 'gold', label: 'Золото 3D', fill: '#ffc928', outline: '#452078' },
  { id: 'pink', label: 'Рожевий глянець', fill: '#ff68b7', outline: '#7f174b' },
  { id: 'blue', label: 'Крижаний синій', fill: '#58d0ff', outline: '#123d82' },
  { id: 'violet', label: 'Фіолетовий', fill: '#c18aff', outline: '#4b2379' }
];
const NAME_FONTS = [
  { label: 'Об’ємний', value: '"Arial Black", "Trebuchet MS", sans-serif' },
  { label: 'Дитячий', value: '"Comic Sans MS", "Trebuchet MS", cursive' },
  { label: 'Класичний', value: 'Georgia, "Times New Roman", serif' },
  { label: 'Сучасний', value: 'Verdana, Arial, sans-serif' }
];
const DEFAULT_NAME_STYLE = {
  x: 0.565,
  y: 0.165,
  rotation: 0,
  scale: 1,
  fontFamily: NAME_FONTS[0].value,
  fill: NAME_PRESETS[0].fill,
  outline: NAME_PRESETS[0].outline,
  outlineWidth: 0.18,
  preset: NAME_PRESETS[0].id
};

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const adjustColor = (color, amount) => {
  const value = Number.parseInt(color.slice(1), 16);
  const channels = [value >> 16, (value >> 8) & 0xff, value & 0xff];
  return `#${channels.map((channel) => {
    const adjusted = amount > 0
      ? channel + (255 - channel) * amount
      : channel * (1 + amount);
    return Math.round(adjusted).toString(16).padStart(2, '0');
  }).join('')}`;
};

const getNameLayout = (context, name, width, height, style) => {
  const fontSize = height * 0.085 * style.scale;
  const maxWidth = width * 0.41;
  let textWidth = name.length * fontSize * 0.65;
  if (context) {
    context.save();
    context.font = `900 ${fontSize}px ${style.fontFamily}`;
    textWidth = context.measureText(name).width;
    context.restore();
  }
  const fittedWidth = Math.min(textWidth, maxWidth);

  return {
    x: width * style.x,
    y: height * style.y,
    width: fittedWidth,
    fontSize: textWidth > maxWidth ? fontSize * maxWidth / textWidth : fontSize
  };
};

const drawChildName = (context, name, width, height, style) => {
  if (!name) return;
  const layout = getNameLayout(context, name, width, height, style);
  const { x, y, fontSize } = layout;

  context.save();
  context.translate(x, y);
  context.rotate((style.rotation * Math.PI) / 180);
  context.font = `900 ${fontSize}px ${style.fontFamily}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.lineJoin = 'round';
  context.shadowColor = 'rgba(20, 12, 45, 0.85)';
  context.shadowBlur = fontSize * 0.12;
  context.shadowOffsetX = fontSize * 0.025;
  context.shadowOffsetY = fontSize * 0.13;
  context.lineWidth = fontSize * style.outlineWidth;
  context.strokeStyle = style.outline;
  context.strokeText(name, 0, 0);

  context.shadowColor = 'transparent';
  context.shadowBlur = 0;
  context.shadowOffsetX = 0;
  context.shadowOffsetY = 0;
  context.fillStyle = adjustColor(style.fill, -0.38);
  context.fillText(name, 0, fontSize * 0.11);
  context.lineWidth = fontSize * style.outlineWidth * 0.62;
  context.strokeStyle = adjustColor(style.outline, -0.18);
  context.strokeText(name, 0, 0);
  context.lineWidth = fontSize * style.outlineWidth * 0.24;
  context.strokeStyle = adjustColor(style.outline, 0.62);
  context.strokeText(name, 0, 0);

  const gradient = context.createLinearGradient(0, -fontSize / 2, 0, fontSize / 2);
  gradient.addColorStop(0, adjustColor(style.fill, 0.82));
  gradient.addColorStop(0.3, adjustColor(style.fill, 0.36));
  gradient.addColorStop(0.62, style.fill);
  gradient.addColorStop(1, adjustColor(style.fill, -0.2));
  context.fillStyle = gradient;
  context.fillText(name, 0, 0);
  context.restore();
};

const loadImage = (src) => new Promise((resolve, reject) => {
  const image = new window.Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error('Не вдалося завантажити зображення.'));
  image.src = src;
});

const readImageFile = async (file) => {
  const src = URL.createObjectURL(file);
  try {
    const image = await loadImage(src);
    return {
      id: crypto.randomUUID(),
      name: file.name,
      src,
      width: image.naturalWidth,
      height: image.naturalHeight
    };
  } catch (error) {
    URL.revokeObjectURL(src);
    throw error;
  }
};

const getFormat = (template) => {
  const aspect = template.width / template.height;
  if (aspect > 1.15) return 'landscape';
  if (aspect < 0.87) return 'portrait';
  return 'square';
};

export default function CalendarCreator({ onBack, onSendToSheets }) {
  const [templates, setTemplates] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [formatFilter, setFormatFilter] = useState('all');
  const [photo, setPhoto] = useState(null);
  const [childName, setChildName] = useState('');
  const [nameStyle, setNameStyle] = useState(DEFAULT_NAME_STYLE);
  const [savedCalendars, setSavedCalendars] = useState([]);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [error, setError] = useState('');
  const stageRef = useRef(null);
  const dragRef = useRef(null);
  const nameDragRef = useRef(null);
  const photoRef = useRef(null);
  const templatesRef = useRef(templates);
  const calendarsRef = useRef(savedCalendars);
  const transferredRef = useRef(false);

  const selectedTemplate = templates.find((template) => template.id === selectedId);
  const visibleTemplates = formatFilter === 'all'
    ? templates
    : templates.filter((template) => getFormat(template) === formatFilter);

  useEffect(() => {
    templatesRef.current = templates;
  }, [templates]);
  useEffect(() => {
    calendarsRef.current = savedCalendars;
  }, [savedCalendars]);
  useEffect(() => {
    let cancelled = false;
    Promise.all(BUILT_IN_TEMPLATE_FILES.map(async (name) => {
      const src = `/calendar-templates/${name}`;
      const image = await loadImage(src);
      return {
        id: `built-in-${name}`,
        name,
        src,
        width: image.naturalWidth,
        height: image.naturalHeight,
        builtIn: true
      };
    }))
      .then((loaded) => {
        if (cancelled) return;
        setTemplates((current) => [...current, ...loaded]);
        setSelectedId((current) => current || loaded[0]?.id || '');
      })
      .catch((loadError) => {
        if (!cancelled) setError(loadError.message || 'Не вдалося завантажити вбудовані шаблони.');
      });
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => () => {
    templatesRef.current.forEach((template) => {
      if (!template.builtIn) URL.revokeObjectURL(template.src);
    });
    if (photoRef.current) URL.revokeObjectURL(photoRef.current.src);
    if (!transferredRef.current) {
      calendarsRef.current.forEach((calendar) => URL.revokeObjectURL(calendar.src));
    }
  }, []);

  const addTemplates = async (event) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;
    setError('');
    try {
      const added = await Promise.all(files.map(readImageFile));
      setTemplates((current) => [...current, ...added]);
      setSelectedId((current) => current || added.find((template) => (
        formatFilter === 'all' || getFormat(template) === formatFilter
      ))?.id || '');
    } catch (loadError) {
      setError(loadError.message || 'Не вдалося завантажити шаблон.');
    } finally {
      event.target.value = '';
    }
  };

  const addPhoto = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const added = await readImageFile(file);
      if (photoRef.current) URL.revokeObjectURL(photoRef.current.src);
      photoRef.current = added;
      setPhoto(added);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
    } catch (loadError) {
      setError(loadError.message || 'Не вдалося завантажити фото.');
    } finally {
      event.target.value = '';
    }
  };

  const removeTemplate = (templateId) => {
    const removed = templates.find((template) => template.id === templateId);
    if (removed && !removed.builtIn) URL.revokeObjectURL(removed.src);
    const remaining = templates.filter((template) => template.id !== templateId);
    setTemplates(remaining);
    if (selectedId === templateId) setSelectedId(remaining[0]?.id || '');
  };

  const changeFormat = (format) => {
    setFormatFilter(format);
    const matching = format === 'all'
      ? templates
      : templates.filter((template) => getFormat(template) === format);
    setSelectedId(matching[0]?.id || '');
  };

  const handlePointerDown = (event) => {
    if (!photo || !selectedTemplate) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
  };

  const handleNamePointerDown = (event) => {
    if (!selectedTemplate || !childName.trim()) return;
    event.preventDefault();
    event.stopPropagation();
    stageRef.current?.setPointerCapture(event.pointerId);
    nameDragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
  };

  const handlePointerMove = (event) => {
    const nameDrag = nameDragRef.current;
    if (nameDrag?.pointerId === event.pointerId && stageRef.current && selectedTemplate) {
      const bounds = stageRef.current.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const deltaX = (event.clientX - nameDrag.x) / bounds.width;
      const deltaY = (event.clientY - nameDrag.y) / bounds.height;
      const measureContext = document.createElement('canvas').getContext('2d');
      setNameStyle((current) => {
        const layout = getNameLayout(
          measureContext,
          childName.trim(),
          selectedTemplate.width,
          selectedTemplate.height,
          current
        );
        const angle = (current.rotation * Math.PI) / 180;
        const halfWidth = layout.width / 2 + layout.fontSize * current.outlineWidth;
        const halfHeight = layout.fontSize * (0.7 + current.outlineWidth);
        const rotatedHalfWidth = Math.abs(Math.cos(angle)) * halfWidth
          + Math.abs(Math.sin(angle)) * halfHeight;
        const rotatedHalfHeight = Math.abs(Math.sin(angle)) * halfWidth
          + Math.abs(Math.cos(angle)) * halfHeight;
        const marginX = rotatedHalfWidth / selectedTemplate.width;
        const marginY = rotatedHalfHeight / selectedTemplate.height;
        return {
          ...current,
          x: clamp(current.x + deltaX, marginX, 1 - marginX),
          y: clamp(current.y + deltaY, marginY, 1 - marginY)
        };
      });
      nameDragRef.current = { ...nameDrag, x: event.clientX, y: event.clientY };
      return;
    }

    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId || !stageRef.current) return;
    const bounds = stageRef.current.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    setOffset((current) => ({
      x: current.x + ((event.clientX - drag.x) / bounds.width) * 100,
      y: current.y + ((event.clientY - drag.y) / bounds.height) * 100
    }));
    dragRef.current = { ...drag, x: event.clientX, y: event.clientY };
  };

  const finishDrag = (event) => {
    if (nameDragRef.current?.pointerId === event.pointerId) nameDragRef.current = null;
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
  };

  const chooseNamePreset = (presetId) => {
    const preset = NAME_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    setNameStyle((current) => ({
      ...current,
      preset: preset.id,
      fill: preset.fill,
      outline: preset.outline
    }));
  };

  const createCalendar = async (name, style) => {
    if (!selectedTemplate || !photo) {
      setError('Спочатку виберіть шаблон і завантажте фото.');
      return null;
    }
    const [templateImage, photoImage] = await Promise.all([
      loadImage(selectedTemplate.src),
      loadImage(photo.src)
    ]);
    const canvas = document.createElement('canvas');
    canvas.width = selectedTemplate.width;
    canvas.height = selectedTemplate.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Не вдалося створити зображення календарика.');

    const baseWidth = Math.max(canvas.width, (canvas.height * photoImage.width) / photoImage.height);
    const baseHeight = Math.max(canvas.height, (canvas.width * photoImage.height) / photoImage.width);
    const photoWidth = baseWidth * zoom;
    const photoHeight = baseHeight * zoom;
    const left = (canvas.width - photoWidth) / 2 + (offset.x / 100) * canvas.width;
    const top = (canvas.height - photoHeight) / 2 + (offset.y / 100) * canvas.height;

    context.drawImage(photoImage, left, top, photoWidth, photoHeight);
    context.drawImage(templateImage, 0, 0, canvas.width, canvas.height);
    drawChildName(context, name, canvas.width, canvas.height, style);
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Не вдалося підготувати PNG календарика.'));
      }, 'image/png');
    });
  };

  const saveCalendar = async () => {
    const name = childName.trim();
    if (!name) {
      setError('Введіть ім’я дитини — воно буде гарно надруковане на календарі.');
      return;
    }
    try {
      setError('');
      const blob = await createCalendar(name, { ...nameStyle });
      if (!blob) return;
      const baseName = selectedTemplate.name.replace(/\.[^.]+$/, '');
      const rawName = `${baseName}-${name}`;
      const safeName = rawName.replace(/[<>:"/\\|?*]+/g, '-').trim() || `calendar-${savedCalendars.length + 1}`;
      const fileName = safeName.toLowerCase().endsWith('.png') ? safeName : `${safeName}.png`;
      setSavedCalendars((current) => [...current, {
        id: crypto.randomUUID(),
        name: fileName,
        src: URL.createObjectURL(blob)
      }]);
      setChildName('');
    } catch (exportError) {
      setError(exportError.message || 'Не вдалося створити календарик.');
    }
  };

  const downloadCalendar = (calendar) => {
    const link = document.createElement('a');
    link.href = calendar.src;
    link.download = calendar.name;
    link.click();
  };

  const removeCalendar = (calendarId) => {
    const removed = savedCalendars.find((calendar) => calendar.id === calendarId);
    if (removed) URL.revokeObjectURL(removed.src);
    setSavedCalendars((current) => current.filter((calendar) => calendar.id !== calendarId));
  };

  const sendToPrintEditor = () => {
    if (!savedCalendars.length) {
      setError('Спочатку додайте готові календарики до списку.');
      return;
    }
    const pages = savedCalendars.map((calendar) => ({
      kind: 'calendar',
      name: calendar.name,
      src: calendar.src,
      format: 'PNG'
    }));
    onSendToSheets(pages);
    transferredRef.current = true;
  };

  const photoAspect = photo ? photo.width / photo.height : 1;
  const templateAspect = selectedTemplate ? selectedTemplate.width / selectedTemplate.height : 1;
  const photoWidth = photoAspect > templateAspect ? (photoAspect / templateAspect) * 100 : 100;
  const photoHeight = photoAspect > templateAspect ? 100 : (templateAspect / photoAspect) * 100;
  const nameLayout = selectedTemplate && childName.trim()
    ? getNameLayout(
      document.createElement('canvas').getContext('2d'),
      childName.trim(),
      selectedTemplate.width,
      selectedTemplate.height,
      nameStyle
    )
    : null;

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-gradient-to-br from-slate-100 to-slate-200">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/40 bg-white/70 px-6 py-3 shadow-sm backdrop-blur-xl">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Створення календариків</h1>
          <p className="text-xs text-slate-500">Шаблони для подарункових календарів · горизонтальний формат A4</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={saveCalendar} className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700">
            <CalendarDays size={16} /> Додати до готових
          </button>
          <button type="button" onClick={sendToPrintEditor} disabled={!savedCalendars.length} className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50">
            <Send size={16} /> Передати {savedCalendars.length || ''} у Генератор
          </button>
          <button type="button" onClick={onBack} className="rounded-lg bg-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-300">← В меню</button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <aside className="w-80 shrink-0 overflow-y-auto border-r border-slate-200 bg-white/70 p-5">
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-semibold text-blue-700 hover:bg-blue-100">
            <FileUp size={18} /> Завантажити шаблон(и)
            <input type="file" multiple accept="image/png,image/jpeg,image/webp" onChange={addTemplates} className="hidden" />
          </label>
          <p className="mt-2 text-xs leading-5 text-slate-500">Для прозорих вирізів використовуйте PNG із прозорим фоном у місці для фото.</p>

          <div className="mt-5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">Подарункові шаблони</h2>
              <select
                value={formatFilter}
                onChange={(event) => changeFormat(event.target.value)}
                aria-label="Формат шаблону"
                className="max-w-36 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600"
              >
                <option value="all">Усі формати</option>
                <option value="landscape">Горизонтальні</option>
                <option value="portrait">Вертикальні</option>
                <option value="square">Квадратні</option>
              </select>
            </div>
            {visibleTemplates.length ? visibleTemplates.map((template) => (
              <div key={template.id} className={`flex items-center gap-2 rounded-xl border p-2 ${selectedId === template.id ? 'border-blue-400 bg-blue-50' : 'border-slate-200 bg-white'}`}>
                <button type="button" onClick={() => setSelectedId(template.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <img src={template.src} alt="" className="h-14 w-14 shrink-0 rounded-lg bg-slate-100 object-contain" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-slate-700">{template.name}</span>
                    <span className="text-xs text-slate-400">{template.width} × {template.height}</span>
                  </span>
                </button>
                <button type="button" onClick={() => removeTemplate(template.id)} aria-label={`Видалити ${template.name}`} className="rounded p-2 text-slate-400 hover:bg-red-50 hover:text-red-600">
                  <Trash2 size={16} />
                </button>
              </div>
            )) : (
              <div className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-xs leading-5 text-slate-500">
                У цьому форматі шаблонів ще немає. Виберіть інший формат або завантажте свої шаблони.
              </div>
            )}
          </div>

          <label className="mt-5 block text-xs font-semibold text-slate-600">
            Ім’я дитини на календарі
            <input
              type="text"
              value={childName}
              onChange={(event) => setChildName(event.target.value)}
              placeholder="Наприклад, Марійка"
              maxLength={40}
              className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-700"
            />
            <span className="mt-1 block font-normal text-slate-400">З’явиться золотим об’ємним написом на шаблоні.</span>
          </label>

          {childName.trim() && (
            <section className="mt-4 space-y-3 rounded-xl border border-amber-200 bg-white p-3">
              <h3 className="text-sm font-semibold text-slate-700">Оформлення імені</h3>
              <p className="text-xs text-slate-500">Перетягніть напис прямо на календарі.</p>
              <div className="grid grid-cols-2 gap-2">
                {NAME_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={nameStyle.preset === preset.id}
                    onClick={() => chooseNamePreset(preset.id)}
                    className={`flex items-center gap-2 rounded-lg border px-2 py-2 text-left text-xs ${nameStyle.preset === preset.id ? 'border-amber-500 bg-amber-50' : 'border-slate-200 hover:bg-slate-50'}`}
                  >
                    <span className="h-4 w-4 shrink-0 rounded-full border" style={{ backgroundColor: preset.fill, borderColor: preset.outline }} />
                    <span className="truncate text-slate-700">{preset.label}</span>
                  </button>
                ))}
              </div>
              <label className="block text-xs font-medium text-slate-600">
                Шрифт
                <select
                  value={nameStyle.fontFamily}
                  onChange={(event) => setNameStyle((current) => ({ ...current, fontFamily: event.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm"
                >
                  {NAME_FONTS.map((font) => <option key={font.value} value={font.value}>{font.label}</option>)}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="flex items-center justify-between gap-2 text-xs text-slate-600">
                  Колір
                  <input
                    type="color"
                    value={nameStyle.fill}
                    onChange={(event) => setNameStyle((current) => ({ ...current, fill: event.target.value, preset: '' }))}
                    aria-label="Колір тексту імені"
                    className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                </label>
                <label className="flex items-center justify-between gap-2 text-xs text-slate-600">
                  Обводка
                  <input
                    type="color"
                    value={nameStyle.outline}
                    onChange={(event) => setNameStyle((current) => ({ ...current, outline: event.target.value, preset: '' }))}
                    aria-label="Колір обводки імені"
                    className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                </label>
              </div>
              <label className="block text-xs text-slate-600">
                Товщина обводки · {Math.round(nameStyle.outlineWidth * 100)}%
                <input
                  type="range"
                  min="0.05"
                  max="0.32"
                  step="0.01"
                  value={nameStyle.outlineWidth}
                  onChange={(event) => setNameStyle((current) => ({ ...current, outlineWidth: Number(event.target.value) }))}
                  aria-label="Товщина обводки імені"
                  className="mt-1 w-full accent-amber-500"
                />
              </label>
              <label className="block text-xs text-slate-600">
                Розмір · {Math.round(nameStyle.scale * 100)}%
                <input
                  type="range"
                  min="0.55"
                  max="1.5"
                  step="0.01"
                  value={nameStyle.scale}
                  onChange={(event) => setNameStyle((current) => ({ ...current, scale: Number(event.target.value) }))}
                  aria-label="Розмір імені"
                  className="mt-1 w-full accent-amber-500"
                />
              </label>
              <label className="block text-xs text-slate-600">
                Поворот · {nameStyle.rotation}°
                <input
                  type="range"
                  min="-180"
                  max="180"
                  step="1"
                  value={nameStyle.rotation}
                  onChange={(event) => setNameStyle((current) => ({ ...current, rotation: Number(event.target.value) }))}
                  aria-label="Поворот імені"
                  className="mt-1 w-full accent-amber-500"
                />
              </label>
            </section>
          )}

          <label className={`mt-6 flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold ${photo ? 'border-fuchsia-200 bg-fuchsia-50 text-fuchsia-700 hover:bg-fuchsia-100' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}>
            <ImagePlus size={18} /> {photo ? 'Замінити фото' : 'Завантажити фото людини'}
            <input type="file" accept="image/*" onChange={addPhoto} className="hidden" />
          </label>

          {photo && (
            <div className="mt-5 rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between text-sm font-semibold text-slate-700">
                <span>Розмір фото</span>
                <span>{Math.round(zoom * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.3"
                max="3"
                step="0.01"
                value={zoom}
                onChange={(event) => setZoom(Number(event.target.value))}
                aria-label="Масштаб фото"
                className="mt-3 w-full accent-fuchsia-600"
              />
              <p className="mt-2 flex items-center gap-2 text-xs text-slate-500"><Move size={14} /> Перетягніть фото на макеті, щоб вирівняти його.</p>
            </div>
          )}

          {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        </aside>

        <main className="min-w-0 flex-1 overflow-auto p-6 md:p-8">
          <div className="mx-auto max-w-5xl">
            <div className="mb-5">
              <h2 className="text-lg font-semibold text-slate-800">Попередній перегляд</h2>
              <p className="text-sm text-slate-500">Фото розміщується під шаблоном, тож видно його крізь прозорий виріз.</p>
            </div>
            {selectedTemplate ? (
              <div
                ref={stageRef}
                className={`relative mx-auto w-full max-w-4xl touch-none overflow-hidden rounded-xl border border-slate-300 bg-[linear-gradient(45deg,#e2e8f0_25%,transparent_25%),linear-gradient(-45deg,#e2e8f0_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#e2e8f0_75%),linear-gradient(-45deg,transparent_75%,#e2e8f0_75%)] bg-[length:24px_24px] bg-[position:0_0,0_12px,12px_-12px,-12px_0] shadow-lg ${photo ? 'cursor-grab active:cursor-grabbing' : ''}`}
                style={{ aspectRatio: `${selectedTemplate.width} / ${selectedTemplate.height}` }}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={finishDrag}
                onPointerCancel={finishDrag}
              >
                {photo && (
                  <img
                    src={photo.src}
                    alt="Фото для календарика"
                    draggable="false"
                    className="pointer-events-none absolute max-w-none select-none"
                    style={{
                      width: `${photoWidth * zoom}%`,
                      height: `${photoHeight * zoom}%`,
                      left: `${50 + offset.x}%`,
                      top: `${50 + offset.y}%`,
                      transform: 'translate(-50%, -50%)'
                    }}
                  />
                )}
                <img src={selectedTemplate.src} alt={selectedTemplate.name} draggable="false" className="pointer-events-none absolute inset-0 h-full w-full select-none object-fill" />
                {nameLayout && (
                  <svg
                    aria-hidden="true"
                    viewBox={`0 0 ${selectedTemplate.width} ${selectedTemplate.height}`}
                    className="absolute inset-0 h-full w-full"
                  >
                    <defs>
                      <linearGradient id="calendar-child-name-gradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={adjustColor(nameStyle.fill, 0.82)} />
                        <stop offset="30%" stopColor={adjustColor(nameStyle.fill, 0.36)} />
                        <stop offset="62%" stopColor={nameStyle.fill} />
                        <stop offset="100%" stopColor={adjustColor(nameStyle.fill, -0.2)} />
                      </linearGradient>
                    </defs>
                    <g
                      transform={`rotate(${nameStyle.rotation} ${nameLayout.x} ${nameLayout.y})`}
                      onPointerDown={handleNamePointerDown}
                      style={{ cursor: 'move', touchAction: 'none' }}
                    >
                      <text
                        x={nameLayout.x}
                        y={nameLayout.y + nameLayout.fontSize * 0.11}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fontFamily={nameStyle.fontFamily}
                        fontSize={nameLayout.fontSize}
                        fontWeight="900"
                        fill={adjustColor(nameStyle.fill, -0.38)}
                        stroke={nameStyle.outline}
                        strokeWidth={nameLayout.fontSize * nameStyle.outlineWidth}
                        strokeLinejoin="round"
                      >
                        {childName.trim()}
                      </text>
                      <text
                        x={nameLayout.x}
                        y={nameLayout.y}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fontFamily={nameStyle.fontFamily}
                        fontSize={nameLayout.fontSize}
                        fontWeight="900"
                        fill="url(#calendar-child-name-gradient)"
                        stroke={nameStyle.outline}
                        strokeWidth={nameLayout.fontSize * nameStyle.outlineWidth}
                        strokeLinejoin="round"
                        paintOrder="stroke fill"
                        style={{ filter: 'drop-shadow(0 3px 4px rgba(20, 12, 45, 0.85))' }}
                      >
                        {childName.trim()}
                      </text>
                    </g>
                  </svg>
                )}
              </div>
            ) : templates.length ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-xs leading-5 text-slate-500">
                У цьому форматі шаблонів ще немає. Завантажте шаблон відповідної орієнтації або виберіть «Усі формати».
              </div>
            ) : (
              <div className="flex min-h-80 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-white/50 p-8 text-center text-slate-500">
                <CalendarDays size={44} className="mb-4 text-blue-400" />
                <p className="font-medium">Завантажте шаблони календариків, щоб почати.</p>
                <p className="mt-2 max-w-md text-sm">Після вибору шаблону завантажте фото, підрівняйте його в прозорому вирізі та збережіть готове зображення.</p>
              </div>
            )}
            <section className="mt-8">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-slate-800">Готові календарики</h3>
                  <p className="text-sm text-slate-500">Можна зберігати кілька, завантажувати кожен окремо або передати всі в генератор.</p>
                </div>
                <span className="rounded-full bg-blue-100 px-3 py-1 text-sm font-semibold text-blue-700">{savedCalendars.length}</span>
              </div>
              {savedCalendars.length ? (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {savedCalendars.map((calendar) => (
                    <div key={calendar.id} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                      <img src={calendar.src} alt={calendar.name} className="h-16 w-24 rounded bg-slate-100 object-contain" />
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-700" title={calendar.name}>{calendar.name}</span>
                      <button type="button" onClick={() => downloadCalendar(calendar)} aria-label={`Завантажити ${calendar.name}`} className="rounded-lg p-2 text-emerald-700 hover:bg-emerald-50">
                        <Download size={18} />
                      </button>
                      <button type="button" onClick={() => removeCalendar(calendar.id)} aria-label={`Видалити ${calendar.name}`} className="rounded-lg p-2 text-red-500 hover:bg-red-50">
                        <Trash2 size={18} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white/50 p-6 text-center text-sm text-slate-500">
                  Налаштуйте фото й натисніть «Додати до готових».
                </div>
              )}
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}
