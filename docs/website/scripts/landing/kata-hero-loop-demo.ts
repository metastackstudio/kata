import TypeIt from "typeit";

export type KataHeroLoopStage = {
  label: string;
  command: string;
  result: string;
  note: string;
};

/** Operating-loop hero: stage keys and replay run the typed command; switching stages cancels in-flight typing. */
export function initKataHeroLoopDemo(demo: HTMLElement): void {
  const stages = JSON.parse(demo.dataset.stages || "[]") as KataHeroLoopStage[];
  const command = demo.querySelector<HTMLElement>("[data-command]")!;
  const result = demo.querySelector<HTMLElement>("[data-result]")!;
  const note = demo.querySelector<HTMLElement>("[data-note]")!;
  const replay = demo.querySelector<HTMLElement>("[data-replay]");

  let animation: TypeIt | undefined;
  let playbackId = 0;
  let selected = 0;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const stopTyping = () => {
    animation?.destroy();
    animation = undefined;
  };

  const replayStage = (index: number) => {
    const stage = stages[index];
    if (!stage) return;
    const id = ++playbackId;
    stopTyping();
    selected = index;
    demo.querySelectorAll<HTMLElement>("[data-stage]").forEach((button) =>
      button.setAttribute(
        "aria-pressed",
        String(Number(button.dataset.stage) === index),
      ),
    );
    note.textContent = stage.note;
    command.textContent = "";
    result.textContent = "";

    if (reducedMotion.matches) {
      command.textContent = stage.command;
      result.textContent = stage.result;
      return;
    }

    animation = new TypeIt(command, {
      strings: stage.command,
      speed: 9,
      cursor: true,
      html: false,
      afterComplete: () => {
        if (id !== playbackId) return;
        result.textContent = stage.result;
      },
    }).go();
  };

  reducedMotion.addEventListener("change", () => {
    if (reducedMotion.matches && animation) replayStage(selected);
  });

  demo.querySelectorAll<HTMLElement>("[data-stage]").forEach((button) =>
    button.addEventListener("click", () =>
      replayStage(Number(button.dataset.stage)),
    ),
  );
  replay?.addEventListener("click", () => replayStage(selected));

  let installCommand = "brew install kata";
  demo.querySelectorAll<HTMLButtonElement>("[data-os]").forEach((button) =>
    button.addEventListener("click", () => {
      installCommand = button.dataset.installCommand || "";
      demo.querySelectorAll<HTMLButtonElement>("[data-os]").forEach((option) =>
        option.setAttribute("aria-pressed", String(option === button)),
      );
      const prompt = demo.querySelector<HTMLElement>("[data-install-prompt]");
      const code = demo.querySelector<HTMLElement>("[data-install-code]");
      if (prompt) {
        prompt.textContent = button.dataset.osLabel === "Windows" ? ">" : "$";
      }
      if (code) code.textContent = installCommand;
    }),
  );

  const copyInstall = demo.querySelector<HTMLButtonElement>("[data-copy]");
  copyInstall?.addEventListener("click", async (event) => {
    const button = event.currentTarget as HTMLButtonElement;
    try {
      await navigator.clipboard.writeText(installCommand);
      button.textContent = "Copied";
    } catch {
      button.textContent = "Copy failed";
    }
    window.setTimeout(() => {
      button.textContent = "Copy";
    }, 1800);
  });
}

export function initKataHeroLoopDemos(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>("[data-demo]").forEach(initKataHeroLoopDemo);
}
