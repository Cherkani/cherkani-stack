"""Display profiles; print only the chosen ID. No callback URLs reach this process."""
import json
import sys
import tkinter as tk
from tkinter import ttk
from chooser_colors import contrast, profile_color

with open(sys.argv[1], encoding="utf-8") as file:
    profiles = json.load(file)["profiles"]

root = tk.Tk()
root.title("Multi Codex")
root.configure(bg="#f4f5f8")
root.geometry("460x480")
root.minsize(420, 350)
frame = tk.Frame(root, bg="#f4f5f8", padx=28, pady=24)
frame.pack(fill="both", expand=True)
tk.Label(frame, text="Choose a Codex profile", font=("sans-serif", 19, "bold"), bg="#f4f5f8", fg="#171a25").pack(anchor="w")
tk.Label(frame, text="Use the profile where you clicked Connect.", font=("sans-serif", 11), bg="#f4f5f8", fg="#62677a").pack(anchor="w", pady=(8, 20))
table_frame = tk.Frame(frame, bg="white")
table_frame.pack(fill="both", expand=True)
listbox = ttk.Treeview(table_frame, columns=("profile", "color"), show="headings", selectmode="browse")
listbox.heading("profile", text="Profile")
listbox.heading("color", text="Icon color")
listbox.column("profile", width=280, anchor="w")
listbox.column("color", width=115, anchor="center")
scrollbar = ttk.Scrollbar(table_frame, orient="vertical", command=listbox.yview)
listbox.configure(yscrollcommand=scrollbar.set)
listbox.pack(side="left", fill="both", expand=True)
scrollbar.pack(side="right", fill="y")
for index, profile in enumerate(profiles):
    color = profile_color(profile)
    tag = "profile{}".format(index)
    listbox.tag_configure(tag, background=color, foreground=contrast(color))
    listbox.insert("", "end", iid=str(index), values=("#{}   {}".format(profile["id"], profile["name"]), color.upper()), tags=(tag,))
footer = tk.Frame(frame, bg="#f4f5f8")
footer.pack(fill="x", pady=(20, 0))

def submit():
    selection = listbox.selection()
    if selection:
        print(profiles[int(selection[0])]["id"], flush=True)
        root.destroy()

button = ttk.Button(footer, text="Continue", command=submit, state="disabled")
button.pack(side="right")
ttk.Button(footer, text="Cancel", command=root.destroy).pack(side="right", padx=8)
listbox.bind("<<TreeviewSelect>>", lambda event: button.configure(state="normal" if listbox.selection() else "disabled"))
root.bind("<Escape>", lambda event: root.destroy())
root.bind("<Return>", lambda event: submit())
root.mainloop()
