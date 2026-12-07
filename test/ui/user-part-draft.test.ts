import { describe, expect, it } from "vitest";
import { defaultPinsForKind, UserPartDraft } from "../../src/user-parts/draft";
import { Wizard, type WizardStep } from "../../src/ui/components/wizard";

describe("UserPartDraft", () => {
    it("exige un libellé à l’étape Identité", () => {
        const draft = new UserPartDraft();
        expect(draft.identityIssue()).toBe("labelRequired");
        draft.label = "  Ma LED  ";
        expect(draft.identityIssue()).toBeUndefined();
    });

    it("nomme les broches ajoutées d’après les rôles requis libres", () => {
        const draft = new UserPartDraft();
        draft.kind = "led";
        expect(draft.addPin(1.4, 2.6)).toEqual({ name: "A", x: 1, y: 3 });
        expect(draft.addPin(5, 5).name).toBe("C");
        expect(draft.addPin(9, 9).name).toBe("P3");
    });

    it("setKind réinitialise les paramètres et pose les broches par défaut", () => {
        const draft = new UserPartDraft();
        draft.attrs = { stale: "1" };
        draft.setKind("led");
        expect(draft.attrs.stale).toBeUndefined();
        expect(draft.pins).toEqual(defaultPinsForKind("led"));
    });

    it("produit une pièce valide avec tags et SVG par défaut", () => {
        const draft = new UserPartDraft();
        draft.label = "Bouton";
        draft.tags = "a, b; c";
        draft.setKind("pushbutton");
        const result = draft.validate();
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        expect(result.part.tags).toEqual(["a", "b", "c"]);
        expect(result.part.svg).toContain("<svg");
        expect(result.part.pins.map((p) => p.name)).toEqual(["1", "2"]);
    });

    it("fromPart copie la pièce sans partager les broches", () => {
        const source = new UserPartDraft();
        source.label = "X";
        source.setKind("led");
        const result = source.validate();
        if (!result.ok) throw new Error("pièce invalide");
        const draft = UserPartDraft.fromPart(result.part);
        draft.updatePin(0, { x: 99 });
        expect(result.part.pins[0]!.x).not.toBe(99);
        expect(draft.type).toBe(result.part.type);
    });
});

describe("Wizard", () => {
    const setup = (validate?: () => string[]) => {
        const entered: string[] = [];
        const step = (label: string, extra: Partial<WizardStep> = {}): WizardStep => ({
            label,
            render: (body) => { body.textContent = label; },
            onEnter: () => entered.push(label),
            ...extra,
        });
        const bar = document.createElement("ol");
        const body = document.createElement("div");
        const wizard = new Wizard([step("un", validate ? { validate } : {}), step("deux")], bar, body);
        wizard.render();
        return { wizard, bar, body, entered };
    };

    it("bloque « Suivant » tant que l’étape est invalide", () => {
        let issues = ["manque"];
        const { wizard, body } = setup(() => issues);
        expect(wizard.next()).toEqual(["manque"]);
        expect(body.textContent).toBe("un");
        issues = [];
        expect(wizard.next()).toEqual([]);
        expect(body.textContent).toBe("deux");
        expect(wizard.isLast).toBe(true);
    });

    it("marque les étapes faites / active et appelle onEnter", () => {
        const { wizard, bar, entered } = setup();
        wizard.next();
        const items = [...bar.querySelectorAll("li")];
        expect(items[0]!.classList.contains("is-done")).toBe(true);
        expect(items[1]!.classList.contains("is-active")).toBe(true);
        wizard.prev();
        expect(wizard.isFirst).toBe(true);
        expect(entered).toEqual(["deux", "un"]);
    });
});
