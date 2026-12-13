const screenshot = document.querySelector(".window");
const image = screenshot.querySelector("img");
const choices = [...document.querySelectorAll(".choices a")];
const viewer = document.querySelector("#viewer");
const fullImage = viewer.querySelector("img");
const download = document.querySelector("#download");
let current = 0;
let lastDialogTrigger = null;
choices[0].dataset.alt = image.alt;

function selectView(index) {
  choices[current].removeAttribute("aria-current");
  current = (index + choices.length) % choices.length;
  const choice = choices[current];
  choice.setAttribute("aria-current", "true");
  screenshot.href = viewer.querySelector("a").href = choice.href;
  image.src = fullImage.src = choice.href;
  image.alt = fullImage.alt = choice.dataset.alt;
  screenshot.querySelector(".titlebar span").textContent = choice.dataset.title || "Neon Breakbeat";
  viewer.querySelector("span").textContent = choice.textContent;
}

choices.forEach((choice, index) => {
  choice.addEventListener("click", event => {
    event.preventDefault();
    selectView(index);
  });
});

screenshot.addEventListener("click", event => {
  event.preventDefault();
  lastDialogTrigger = screenshot;
  selectView(current);
  viewer.showModal();
});
viewer.querySelector(".prev").onclick = () => selectView(current - 1);
viewer.querySelector(".next").onclick = () => selectView(current + 1);
viewer.addEventListener("keydown", event => {
  if (event.key === "ArrowLeft") selectView(current - 1);
  if (event.key === "ArrowRight") selectView(current + 1);
});

document.querySelectorAll('[aria-controls="download"]').forEach(button => {
  button.onclick = () => {
    lastDialogTrigger = button;
    download.showModal();
  };
});
document.querySelectorAll("dialog").forEach(dialog => {
  dialog.querySelector(".dismiss").onclick = () => dialog.close();
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => {
    if (lastDialogTrigger) {
      lastDialogTrigger.focus({ preventScroll: true });
      lastDialogTrigger = null;
    }
  });
});
