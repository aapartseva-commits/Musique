import { modals } from '@mantine/modals'

// Подтверждение в модальном окне Mantine (вместо window.confirm).
// Возвращает Promise<boolean>: true — подтвердили, false — «Отмена» или закрытие окна.
export function confirmAction({ title, text, confirmLabel, danger = false }) {
  return new Promise((resolve) => {
    let answered = false
    const answer = (value) => {
      if (answered) return
      answered = true
      resolve(value)
    }
    modals.openConfirmModal({
      title,
      children: text,
      labels: { confirm: confirmLabel, cancel: 'Отмена' },
      confirmProps: danger ? { color: 'red' } : {},
      onConfirm: () => answer(true),
      onCancel: () => answer(false),
      onClose: () => answer(false),
    })
  })
}

// Подтверждение удаления: красная кнопка «Удалить».
export const confirmDelete = (text) =>
  confirmAction({ title: 'Подтвердите удаление', text, confirmLabel: 'Удалить', danger: true })
