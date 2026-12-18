/**
 * Плагин DeepSeek Harness на русском языке.
 * Названия плагина и инструментов — на русском.
 * Основан на архитектуре "Everything is a Plugin" DeepSeek Harness.
 */

export const name = 'правовой-помощник'

export const inject = ['tools']

export function apply(ctx) {
  console.log('[правовой-помощник] Плагин загружен. Доступны инструменты анализа текста.')

  if (!ctx.tools) {
    console.warn('[правовой-помощник] Сервис tools недоступен')
    return
  }

  // Локальный анализ объёма текста
  ctx.tools.register({
    name: 'анализ_текста',
    description: 'Анализирует предоставленный текст: считает количество символов, слов, предложений и оценивает примерную длину. Полезно для проверки объёма юридических документов и обращений.',
    parameters: {
      type: 'object',
      properties: {
        text: {
          type: 'string',
          description: 'Текст для анализа (можно передать фрагмент документа, обращения или ответа)'
        }
      },
      required: ['text']
    },
    handler: async ({ text }) => {
      if (!text || typeof text !== 'string') {
        return 'Ошибка: необходимо передать текст в параметре text'
      }

      const characters = text.length
      const words = text.trim().split(/\s+/).filter(Boolean).length
      const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0).length
      const paragraphs = text.split(/\n\s*\n/).filter(p => p.trim().length > 0).length

      const result = {
        символов: characters,
        слов: words,
        предложений: sentences,
        абзацев: paragraphs,
        средняя_длина_предложения: sentences > 0 ? Math.round(words / sentences) : 0,
        рекомендация: characters > 5000 ? 'Текст достаточно объёмный. Рекомендуется структурировать по разделам.' : 'Объём текста приемлемый.'
      }

      return JSON.stringify(result, null, 2)
    }
  })

  // Анализ через API DeepSeek
  ctx.tools.register({
    name: 'анализ_через_api',
    description: 'Отправляет текст в DeepSeek API (модель deepseek-flash) и возвращает краткий анализ на русском языке. Требует переменную окружения DEEPSEEK_API_KEY.',
    parameters: {
      type: 'object',
      properties: {
        text: {
          type: 'string',
          description: 'Текст для анализа через API DeepSeek'
        },
        prompt: {
          type: 'string',
          description: 'Дополнительная инструкция для модели (необязательно)'
        }
      },
      required: ['text']
    },
    handler: async ({ text, prompt }) => {
      const apiKey = process.env.DEEPSEEK_API_KEY
      if (!apiKey) {
        return 'Ошибка: не задана переменная окружения DEEPSEEK_API_KEY'
      }
      if (!text || typeof text !== 'string') {
        return 'Ошибка: необходимо передать текст'
      }

      const systemPrompt = 'Ты — помощник по анализу юридических текстов. Отвечай кратко, по существу, на русском языке. Выдели ключевые положения, возможные риски формулировок и рекомендации по улучшению.'
      const userContent = prompt ? `${prompt}\n\nТекст:\n${text}` : text

      try {
        const response = await fetch('https://api.deepseek.com/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
          },
          body: JSON.stringify({
            model: 'deepseek-flash',
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userContent }
            ],
            temperature: 0.3,
            max_tokens: 1024
          })
        })

        if (!response.ok) {
          const err = await response.text()
          return `Ошибка API: ${response.status} ${err}`
        }

        const data = await response.json()
        const content = data.choices?.[0]?.message?.content || 'Пустой ответ модели'
        return content
      } catch (e) {
        return `Ошибка запроса: ${e.message}`
      }
    }
  })
}
