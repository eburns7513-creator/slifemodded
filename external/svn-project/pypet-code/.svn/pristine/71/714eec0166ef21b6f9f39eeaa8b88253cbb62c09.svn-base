#this import statement allows access to the karamba functions
import karamba
import pyvirtualpet
import time, os, random

print 'loading controls...'
pet = pyvirtualpet.Pet()

def prettyText(widget, size, font, shadowflag, color, textname):
	karamba.changeTextSize(widget, textname, size)
	karamba.changeTextFont(widget, textname, font)
	karamba.changeTextShadow(widget, textname, shadowflag)
	karamba.changeTextColor(widget, textname, color[0], color[1], color[2])

#this is called when your widget is initialized
def initWidget(widget):
	action = pet.action
	karamba.openTheme('superkarambapet_pet.theme')
	#print action

#This is called when your widget is closed.  You can use this to clean
#up open files, etc.  You don't need to delete text and images in your
#theme.  That is done automatically.  This callback is just for cleaning up
#external things.  Most people don't need to put anything here.
def widgetClosed(widget):
    pass


################
# MY FUNCTIONS #
################

def checkBlank():
	blanked = os.popen('dcop kdesktop KScreensaverIface isBlanked')
	blanked = blanked.readline()[:-1]
	if blanked == 'true' and not pet.away:
		pet.speed = pet.speed*5
		pet.away = 1
		print 'slowed down it\'s metabolism'
		exit()
	elif blanked == 'false' and pet.away:
		pet.speed = pet.speed/5
		pet.away = 0
		print 'slowed down it\'s metabolism'

def updateGraph(widget):
	karamba.setGraphValue(widget, karamba.getThemeGraph(widget, 'energygraph'), int(pet.status.energy.get()))
	karamba.setGraphValue(widget, karamba.getThemeGraph(widget, 'hungrygraph'), int(pet.status.hunger.get()))
	karamba.setGraphValue(widget, karamba.getThemeGraph(widget, 'bladdergraph'), int(pet.status.bladder.get()))
	karamba.setGraphValue(widget, karamba.getThemeGraph(widget, 'happinessgraph'), int(pet.status.happiness.get()))
	karamba.setGraphValue(widget, karamba.getThemeGraph(widget, 'socialgraph'), int(pet.status.social.get()))
	karamba.setGraphValue(widget, karamba.getThemeGraph(widget, 'circadianrhythmgraph'), int(pet.rhythm_position))
	karamba.redrawWidget(widget)

####################
# END MY FUNCTIONS #
####################

#this is called everytime your widget is updated
#the update inverval is specified in the .theme file
def widgetUpdated(widget):
	if random.randrange(1,20) == 20:
		#This block is to determine if the owner is actually there or not, should be governed by a config option
		checkBlank()
	action = str(pet.tick())

	updateGraph(widget)

	action = pet.action
	karamba.callTheme(widget,'superkarambapet_pet',action)

#This gets called everytime our widget is clicked.
#Notes:
#  widget = reference to our widget
#  x = x position (relative to our widget)
#  y = y position (relative to our widget)
#  botton = button clicked:
#                    1 = Left Mouse Button
#                    2 = Middle Mouse Button
#                    3 = Right Mouse Button, but this will never happen
#                        because the right mouse button brings up the
#                        Karamba menu.
#                    4,5 = Scroll wheel up and down
def widgetClicked(widget, x, y, button):
	#This is _NOT_ a good way to do this, but I cant figure out the 'official' way
	if button == 1:
		if (x > 6) and (x < 56) and (y > 78) and (y < 103): #defines the feed button
			if pet.light:
				pet.feed()
				print 'fed.'
				karamba.callTheme(widget, 'superkarambapet_pet', 'eat')
			else:
				print 'cant feed, pet is sleeping.'
		if (x > 62) and (x < 87) and (y > 78) and (y < 103): #defines the feed button
			lightbulb = karamba.getThemeImage(widget, 'lightbulb')
			print lightbulb
			pet.lightToggle()
			print 'light toggled.'
			if pet.light:
				karamba.callTheme(widget, 'superkarambapet_pet', 'wake')
			else:
				print karamba.setImagePath(widget, lightbulb, "./images/lightbulb_off_mini.png")
				karamba.callTheme(widget, 'superkarambapet_pet', 'sleep')
			if pet.light == 1:
				print karamba.setImagePath(widget, lightbulb, "./images/lightbulb_on_mini.png")
				karamba.callTheme(widget, 'superkarambapet_pet', 'wake')

#This gets called everytime our widget is clicked.
#Notes
#  widget = reference to our widget
#  x = x position (relative to our widget)
#  y = y position (relative to our widget)
#  botton = button being held:
#                    0 = No Mouse Button
#                    1 = Left Mouse Button
#                    2 = Middle Mouse Button
#                    3 = Right Mouse Button, but this will never happen
#                        because the right mouse button brings up the
#                        Karamba menu.
def widgetMouseMoved(widget, x, y, button):
    #Warning:  Don't do anything too intensive here
    #You don't want to run some complex piece of code everytime the mouse moves
    pass


#This gets called when an item is clicked in a popup menu you have created.
#  menu = a reference to the menu
#  id = the number of the item that was clicked.
def menuItemClicked(widget, menu, id):
    pass

#This gets called when an item is clicked in the theme CONFIGURATION menu,
#not the popup menus that you create.
#  key = the reference to the configuration key that was changed
#  value = the new value (true or false) that was selected
def menuOptionChanged(widget, key, value):
    pass

#This gets called when a meter (image, text, etc) is clicked.
# NOTE you must use attachClickArea() to make a meter
# clickable.
#  widget = reference to your theme
#  meter = the meter clicked
#  button = the button clicked (see widgetClicked for button numbers)
def meterClicked(widget, meter, button):
	pass

#This gets called when a command you have executed with executeInteractive() outputs something
#to stdout.  This way you can get the output of for example kdialog without freezing up the widget
#waiting for kdialog to end.
#  widget = reference to your theme
#  pid = process number of the program outputting (use this if you execute more than out process)
#  output = the text the program outputted to stdout
def commandOutput(widget, pid, output):
    pass

#This gets called when another theme sends a message.
#  widget = reference to your theme
#  caller = "pretty" name or regular name (name of theme file with a number attached) of sending theme
#  output = the text sent.
def themeNotify(widget, caller, message):
    pass

#This gets called when an item is dropped on this widget.
# NOTE you have to call acceptDrops() before your widget will accept drops.
#  widget = reference to your theme
#  dropText = the text of the dropped item (probably a URL to it's location in KDE)
#  x = the x position on the theme relative to the upper left corner
#  y = the y position on the theme relative to the upper left corner
def itemDropped(widget, dropText, x, y):
    pass


#This gets called when a new program is LOADING in KDE.  When it is done
#loading, startupRemoved() is called, followed by taskAdded().
#  widget = reference to your widget
#  task = A refence to the task that is starting.
def startupAdded(widget, startup):
    pass

#This gets called when a new program is done LOADING in KDE.
#  widget = reference to your widget
#  task = A refence to the task that just finished loading.
def startupRemoved(widget, startup):
    pass

#This is called every time a new task (program) is started in KDE.
#  widget = reference to your widget
#  task = A refence to the new task.  Call getTaskInfo() with this reference
#         to get the name, etc of this new task.
def taskAdded(widget, task):
    pass

#This is called everytime a task (program) is closed in KDE.
#  widget = reference to your widget
#  task = A refence to the task.
def taskRemoved(widget, task):
    pass

#This is called everytime a different task gains focus (IE, the user clicks
#on a different window).
#  widget = reference to your widget
#  task = A refence to the task.  Call getTaskInfo() with this reference
#         to get the name, etc of this new task.
def activeTaskChanged(widget, task):
    pass

#This is called everytime the systray you created with createSystray() is updated
def systrayUpdated(widget):
    pass

#This is called everytime the current desktop changes
#  widget = reference to your widget
#  desktop = the current desktop
def desktopChanged(widget, desktop):
    pass

#This is called everytime the wallpaper changes on a desktop
#  widget = reference to your widget
#  desktop = the desktop whose wallpaper changed
def wallpaperChanged(widget, desktop):
    pass

#This is called everytime there is a key press in any focused input field
#  widget = reference to your widget
#  meter = reference to an input box
#  char = the key that was pressed
def keyPressed(widget, meter, char):
    pass

# This will be printed when the widget loads.
print "Loaded controls"
