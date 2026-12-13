// День раньше начала сохранённой истории — данных о прослушиваниях нет.
export const isBeforeHistory = (dateKey, startKey) => Boolean(startKey) && dateKey < startKey
