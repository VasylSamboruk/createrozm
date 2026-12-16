import { useState } from 'react';
import { ArrowLeft, CalendarDays, Gift, Sparkles } from 'lucide-react';
import CalendarColoringCreator from './CalendarColoringCreator';
import CalendarCreator from './CalendarCreator';

export default function CalendarWorkspace({ onBack, onSendToSheets }) {
  const [tool, setTool] = useState(null);

  if (tool === 'gift') {
    return <CalendarCreator onBack={() => setTool(null)} onSendToSheets={onSendToSheets} />;
  }
  if (tool === 'coloring') {
    return <CalendarColoringCreator onBack={() => setTool(null)} onSendToSheets={onSendToSheets} />;
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-slate-100 via-blue-50 to-violet-100 p-6">
      <div className="mb-10 flex w-full max-w-4xl items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-800">Створення календариків</h1>
          <p className="mt-2 text-slate-500">Оберіть формат роботи з календарями</p>
        </div>
        <button type="button" onClick={onBack} className="flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-medium text-slate-600 shadow-sm hover:bg-slate-50">
          <ArrowLeft size={17} /> Головне меню
        </button>
      </div>

      <div className="grid w-full max-w-4xl gap-6 md:grid-cols-2">
        <button
          type="button"
          onClick={() => setTool('gift')}
          className="group flex min-h-72 flex-col items-start rounded-3xl border border-amber-200 bg-white p-8 text-left shadow-md transition hover:-translate-y-1 hover:border-amber-300 hover:shadow-xl"
        >
          <span className="rounded-2xl bg-gradient-to-br from-amber-100 to-orange-100 p-4 text-amber-700 transition group-hover:scale-105">
            <Gift size={34} />
          </span>
          <span className="mt-6 text-xl font-bold text-slate-800">Подарункові шаблони</span>
          <span className="mt-2 text-sm leading-6 text-slate-500">Шість готових горизонтальних шаблонів: вставте фото, підрівняйте його, збережіть окремо або передайте календарики до PDF-генератора.</span>
          <span className="mt-auto pt-6 text-sm font-semibold text-amber-700">Відкрити шаблони →</span>
        </button>

        <button
          type="button"
          onClick={() => setTool('coloring')}
          className="group flex min-h-72 flex-col items-start rounded-3xl border border-violet-200 bg-white p-8 text-left shadow-md transition hover:-translate-y-1 hover:border-violet-300 hover:shadow-xl"
        >
          <span className="rounded-2xl bg-gradient-to-br from-violet-100 to-fuchsia-100 p-4 text-violet-700 transition group-hover:scale-105">
            <Sparkles size={34} />
          </span>
          <span className="mt-6 text-xl font-bold text-slate-800">Календар-розмальовка</span>
          <span className="mt-2 text-sm leading-6 text-slate-500">Додайте по фото на кожен із 12 місяців. AI перетворить фото на контури, а точні дати сформують готові сторінки для друку.</span>
          <span className="mt-auto flex items-center gap-2 pt-6 text-sm font-semibold text-violet-700"><CalendarDays size={16} /> Створити 12 місяців →</span>
        </button>
      </div>
    </div>
  );
}
