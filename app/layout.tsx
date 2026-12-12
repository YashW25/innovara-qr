import "./style.css";
export const metadata = {
  title: "QR Codes & Redirects | Innovara Dynamics",
  robots: { index: false, follow: false },
  icons: { icon: "/logo.png" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
