import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'

// Vitest berjalan tanpa globals, jadi Testing Library tidak membersihkan DOM otomatis.
afterEach(() => {
  cleanup()
})
