import { providerName } from "@/lib/env";
import Workspace from "@/components/Workspace";

export const dynamic = "force-dynamic";
export default function Home() {
  return (
    <Workspace
      mode={
        providerName() === "mock"
          ? "Mock"
          : providerName() === "openai"
            ? "OpenAI"
            : "Unconfigured"
      }
    />
  );
}
