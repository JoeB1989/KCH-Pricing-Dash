import { UploadWizard } from "./_components/UploadWizard";

export const metadata = {
  title: "Upload Quotes | 3PL Market Intelligence",
};

export default function UploadPage() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-zinc-900">Upload Quotes</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Import a CSV file, map its columns to the quotes database, then review
          and upload.
        </p>
      </div>
      <UploadWizard />
    </main>
  );
}
