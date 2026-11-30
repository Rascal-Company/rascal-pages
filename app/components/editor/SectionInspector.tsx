"use client";

import { useState } from "react";
import { ChevronLeft, X } from "lucide-react";
import type {
  Section,
  SectionContentMap,
  SectionType,
  SectionStyle,
} from "@/src/lib/templates";
import { SECTION_TYPE_LABELS } from "@/src/lib/templates";
import SegmentedControl from "@/app/components/ui/segmented-control";
import BlockEditor from "./BlockEditor";
import { sectionDisplayName } from "@/src/lib/section-name";
import SectionStyleInspector from "./SectionStyleInspector";
import FluidBlockInspector from "./FluidBlockInspector";
import { useFluidEditor } from "@/app/components/blocks/fluid/FluidEditorContext";
import {
  autoMobileLayout,
  clampRect,
  columnsFor,
  materializeMobile,
  rectFor,
  withRect,
  type FluidBlock,
  type FluidContent,
} from "@/src/lib/fluid";

const BLOCK_LABELS = { text: "Teksti", image: "Kuva", button: "Painike", component: "Valmis osio" } as const;

type SectionInspectorProps = {
  section: Section;
  onUpdateContent: (content: SectionContentMap[SectionType]) => void;
  onUpdateStyle: (patch: Partial<SectionStyle>) => void;
  onClose: () => void;
  crmEnabled: boolean;
};

/**
 * Valitun osion tarkastin, telakoituna kankaan oikeaan reunaan (Squarespacen
 * tapaan): ei peitä sivua eikä vaadi raahaamista sivuun.
 */
export default function SectionInspector({
  section,
  onUpdateContent,
  onUpdateStyle,
  onClose,
  crmEnabled,
}: SectionInspectorProps) {
  const [tab, setTab] = useState<"content" | "style">("content");
  const fluid = useFluidEditor();
  const fluidContent = section.type === "fluid" ? (section.content as FluidContent) : null;
  const selectedIds = fluid?.selection?.sectionId === section.id ? fluid.selection.blockIds : [];
  // Tarkastin näyttää lohkon ominaisuudet vain, kun valittuna on yksi lohko.
  const selectedBlock =
    fluidContent && selectedIds.length === 1
      ? fluidContent.blocks.find((b) => b.id === selectedIds[0])
      : undefined;

  if (fluid && fluidContent && selectedBlock) {
    const commitBlocks = (blocks: FluidBlock[]) =>
      fluid.commit(section.id, { ...fluidContent, blocks });
    return (
      <aside className="overlay-pop flex w-[340px] shrink-0 flex-col border-l border-border bg-card" aria-label="Lohko">
        <div className="flex items-center gap-2 border-b border-border px-3 py-3">
          <button
            type="button"
            onClick={() => fluid.select(section.id, null)}
            aria-label="Takaisin osioon"
            title="Takaisin osioon"
            className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-caption font-medium uppercase tracking-wide text-muted-foreground">
              {sectionDisplayName(section)} · lohko
            </p>
            <h2 className="truncate text-sm font-semibold">
              {selectedBlock.type === "component"
                ? SECTION_TYPE_LABELS[selectedBlock.content.sectionType]
                : BLOCK_LABELS[selectedBlock.type]}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Sulje tarkastin"
            className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-4">
          <FluidBlockInspector
            key={selectedBlock.id}
            crmEnabled={crmEnabled}
            block={selectedBlock}
            layout={fluid.layout}
            rect={rectFor(selectedBlock, fluid.layout, autoMobileLayout(fluidContent.blocks))}
            onRectChange={(rect) => {
              const base =
                fluid.layout === "mobile" ? materializeMobile(fluidContent.blocks) : fluidContent.blocks;
              const next = clampRect(rect, columnsFor(fluid.layout));
              commitBlocks(base.map((b) => (b.id === selectedBlock.id ? withRect(b, fluid.layout, next) : b)));
            }}
            onChange={(next) =>
              commitBlocks(fluidContent.blocks.map((b) => (b.id === next.id ? next : b)))
            }
            onRemove={() => {
              commitBlocks(fluidContent.blocks.filter((b) => b.id !== selectedBlock.id));
              fluid.select(section.id, null);
            }}
          />
        </div>
      </aside>
    );
  }

  return (
    <aside
      className="overlay-pop flex w-[340px] shrink-0 flex-col border-l border-border bg-card"
      aria-label={`Osio: ${sectionDisplayName(section)}`}
    >
      <div className="flex items-center gap-2 border-b border-border px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="text-caption font-medium uppercase tracking-wide text-muted-foreground">
            Osio
          </p>
          <h2 className="truncate text-sm font-semibold">{sectionDisplayName(section)}</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Sulje tarkastin (Esc)"
          title="Sulje (Esc)"
          className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <div className="border-b border-border p-3">
        <SegmentedControl
          ariaLabel="Tarkastimen näkymä"
          value={tab}
          onChange={setTab}
          options={[
            { value: "content", label: "Sisältö" },
            { value: "style", label: "Tyyli" },
          ]}
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-4">
        {tab === "content" ? (
          <BlockEditor section={section} onUpdate={onUpdateContent} crmEnabled={crmEnabled} />
        ) : (
          <SectionStyleInspector style={section.style} onChange={onUpdateStyle} />
        )}
      </div>
    </aside>
  );
}
