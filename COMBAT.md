# Diệt Quỷ: Huyết Ấn · Combat update

The live browser game remains a static, dependency-free deployment (apart from the existing vendored rendering runtime). No saves or API schemas changed. The default controller enables the new rules; `?controls=classic` retains the previous combat, including its original controls.

| Layer | Implementation |
|---|---|
| Input and presentation | `arena-main.js`: semantic actions from keyboard and touch, focus, guide, pause, HUD, simulation clock |
| Mechanics | `arena-core.js`: deterministic fixed step. Move rows declare startup/active/recovery, hitbox range/height, impact, mana, launch and cancel data. Damage and hit reactions are resolved here, never by animation callbacks. |
| Progression | Eight existing campaign maps; `hunt-run.js` adds a separate four-encounter run with branching boons, carry-over health/mana and one life. A run never writes campaign progress. |
| Visuals | `arena-scene.js`: existing animated character and side-view camera, layered arenas, attack pose and particle/VFX presentation. |
| Audio | `arena-audio.js`: semantic cues, shared volume controls, distinct weapon/ability layers. |

## Quick playtest

Open **Luyện combo** with the new controls. (1) Hold J or tap four times. (2) Tap J, J, U, I from the floor; the blue mana bar falls when I fires. (3) W+J launches the target: K then K gives two jumps, J can chain in the air. (4) Try J, J, L and another J for dash cancel; Q or T swaps, O changes with the selected weapon. (5) Down, forward+P still spends the separate Ấn lực meter. Use **Khế ước săn quỷ** to enter the new run. Run `node --test tests/*.test.cjs` for automated checks.

This release reuses the approved original hero, the four existing weapon models and the campaign arenas. It does not claim finished frame-by-frame anime production art or new weapon models.
