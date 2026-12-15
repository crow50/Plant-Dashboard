interface FullScreenProps {
  title: string;
  children?: React.ReactNode;
}

export default function FullScreen({ title, children }: FullScreenProps) {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-semibold text-white">{title}</h1>
      {children}
    </main>
  );
}
