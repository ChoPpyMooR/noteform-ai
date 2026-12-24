import "./globals.css";
export const metadata = {
  title: "Noteform · Task assistant",
  description: "Turn rough notes into a prioritized task list.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
