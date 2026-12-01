# Bureaucracy, Please! — Custom Stamp Pack Creator

A browser-based tool for creating multiplayer-ready custom stamp add-on packs for the **Bureaucracy, Please!** Barotrauma mod (`v1.15+`).

## Features

- Drag-and-drop any PNG stamp imprint (auto-detects exact `sourcerect` dimensions).
- Live interactive preview on a Barotrauma document sheet — drag the stamp directly on the paper to position it.
- Choose from the 4 built-in stamp handle sprites (Red, Blue, Brown, Yellow) or upload your own custom handle PNG.
- Configure Regular Stamp (`35%` size) or Corner Seal (`20%` size), merchant prices, stock, and optional Russian localization.
- Exports a self-contained, XML-only `.zip` add-on mod (zero C# code, so multiplayer servers automatically send it to joining players).

## How to Use

1. Open `index.html` in your browser (or visit the GitHub Pages URL).
2. Add one or more custom stamps and click **Download Mod Pack (.zip)**.
3. Extract the folder inside the `.zip` into `Barotrauma/LocalMods/`.
4. In Barotrauma's **Mods** menu, enable **LuaCsForBarotrauma**, **Bureaucracy, Please!**, and your new stamp pack.
