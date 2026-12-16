export const coloringApiBaseUrl = import.meta.env.VITE_API_URL?.replace(/\/$/, '') || '';

export async function generateColoringImage({
  file,
  prompt = '',
  lineWidth = 'medium',
  style = 'children',
  faceBoost = false,
  options = [],
  calendarMode = false
}) {
  if (!file) throw new Error('Оригінальне фото не знайдено.');

  const formData = new FormData();
  formData.append('image', file);
  formData.append('prompt', prompt);
  formData.append('lineWidth', lineWidth);
  formData.append('style', style);
  formData.append('faceBoost', faceBoost ? '1' : '0');
  formData.append('options', JSON.stringify(options));
  if (calendarMode) formData.append('calendarMode', '1');

  let response;
  try {
    response = await fetch(`${coloringApiBaseUrl}/api/coloring`, {
      method: 'POST',
      body: formData
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Не вдалося з'єднатися з AI-сервером: ${message}`, { cause: error });
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error(`Сервер повернув некоректну відповідь (${response.status}).`);
  }

  if (!response.ok) {
    throw new Error(data?.error || data?.message || `Помилка сервера: ${response.status}`);
  }
  if (!data?.image) throw new Error('AI не повернув готове зображення.');

  return {
    image: data.image,
    tokenUsage: data.tokenUsage,
    quality: data.quality,
    elapsedSeconds: data.elapsedSeconds
  };
}
