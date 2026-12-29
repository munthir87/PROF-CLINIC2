import './globals.css';
import type {Metadata} from 'next';
export const metadata:Metadata={title:'ProfClinic IT Helpdesk',description:'Bilingual employee IT helpdesk ticketing portal'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
