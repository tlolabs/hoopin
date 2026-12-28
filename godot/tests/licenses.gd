extends SceneTree
## Preserve engine and dependency notices even in the offline single HTML file.


func _initialize() -> void:
	var output := FileAccess.open("res://../build/licences.txt", FileAccess.WRITE)
	if not output:
		push_error("Could not create the licence file")
		quit(1)
		return
	output.store_line("Godot Engine · https://godotengine.org")
	output.store_line(Engine.get_license_text())
	for component in Engine.get_copyright_info():
		output.store_line("\n" + component.name)
		for section in component.parts:
			for owner in section.copyright:
				output.store_line("Copyright " + owner)
			output.store_line("License " + section.license)
	var information := Engine.get_license_info()
	for title in information:
		output.store_line("\n" + title + "\n" + information[title])
	for face in ["Barlow", "Display", "Nunito"]:
		output.store_line("\n" + FileAccess.get_file_as_string("res://fonts/" + face + "-OFL.txt"))
	output.close()
	quit()
