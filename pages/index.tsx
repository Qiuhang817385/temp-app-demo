import Image from 'next/image'
import { Geist, Geist_Mono } from 'next/font/google'
import Hello from './component/hello/page'
import Intent from './component/intent/page'

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
})

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})

export default function Home() {
  return (
    <div
      className={`${geistSans.className} ${geistMono.className} flex min-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-black`}
    >
      {/* <Hello /> */}
      <Intent />
    </div>
  )
}
