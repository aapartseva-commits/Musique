import { Button, Menu, Text } from '@mantine/core'

export default function AccountMenu({ email, onLogout, loggingOut, className }) {
  return (
    <Menu position="bottom-end" width={260} radius="md" shadow="md">
      <Menu.Target>
        <Button variant="subtle" px="xs" className={className} loading={loggingOut}>
          Аккаунт
        </Button>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Label><Text size="sm" truncate title={email}>{email}</Text></Menu.Label>
        <Menu.Divider />
        <Menu.Item onClick={onLogout}>Выйти из аккаунта</Menu.Item>
      </Menu.Dropdown>
    </Menu>
  )
}
