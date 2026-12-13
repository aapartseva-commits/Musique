import { Button, Menu, Text } from '@mantine/core'
import { KEYS, useStored, EMPTY_ARR } from '../lib/storage.js'

// Кнопка «Аккаунт» в шапке календаря: вошедшие аккаунты (переключение одним нажатием),
// «Добавить аккаунт» и «Выйти из аккаунта».
export default function AccountMenu({ onSwitch, onAdd, onLogout, className }) {
  const [profiles] = useStored(KEYS.profiles, EMPTY_ARR)
  const [currentId] = useStored(KEYS.currentProfile, null)
  const [accounts] = useStored(KEYS.accounts, null)
  const ids = accounts ?? (currentId ? [currentId] : EMPTY_ARR)
  const signedIn = ids.map((id) => profiles.find((p) => p.id === id)).filter(Boolean)

  return (
    <Menu position="bottom-end" width={260} radius="md" shadow="md">
      <Menu.Target>
        <Button variant="subtle" px="xs" className={className}>
          Аккаунт
        </Button>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Label>Аккаунты</Menu.Label>
        {signedIn.map((p) => {
          const current = p.id === currentId
          return (
            <Menu.Item
              key={p.id}
              onClick={current ? undefined : () => onSwitch(p.id)}
              closeMenuOnClick={!current}
              rightSection={current ? <Text size="sm">✓</Text> : null}
              aria-current={current ? 'true' : undefined}
            >
              <Text size="sm" fw={current ? 700 : 400} truncate>
                {p.login}
              </Text>
            </Menu.Item>
          )
        })}
        <Menu.Divider />
        <Menu.Item onClick={onAdd}>+ Добавить аккаунт</Menu.Item>
        <Menu.Item onClick={onLogout}>Выйти из аккаунта</Menu.Item>
      </Menu.Dropdown>
    </Menu>
  )
}
