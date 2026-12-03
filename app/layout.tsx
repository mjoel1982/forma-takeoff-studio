import type { Metadata } from 'next';
export const metadata:Metadata={title:'Forma Takeoff Studio',description:'Plan review, measurements and assisted takeoffs for Forma.'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
