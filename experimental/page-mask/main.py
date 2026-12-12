from PIL import Image

with open("resources/image.png", "rb") as file:
    img = Image.open(file.read())