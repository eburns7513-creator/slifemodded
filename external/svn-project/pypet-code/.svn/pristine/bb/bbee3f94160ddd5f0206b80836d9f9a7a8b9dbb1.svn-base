#GPL 2, or somethin'
#Dont assume the way I do things is the right way.

import random, time, pygame

DEBUG = False

class Stat:
	"""Holds all the stat modification functions"""

	def __init__(self, value, weight, rate=1):
		self.value = float(value) #Matt: keeping it float just in case
		self.weight = float(weight)
		self.rate = rate

	def __iadd__(self, integer):
		self.value += integer
		return self

	def __isub__(self, integer):
		self.value -= integer
		return self

	def __str__(self):
		return 'value=%s, rate=%s, weight=%s' % (self.value, self.rate, self.weight)

	def get(self,time_delta=None):
		if time_delta:
			return self.value + self.rate*time_delta
		else:
			return self.value

	def set(self,value,rate,weight=None):
		self.value = value
		self.rate = rate
		if weight is not None:
			self.weight = weight

	def tick(self,time_delta):
		"""Apply the rate of change by the time passed in seconds"""
		self.value += self.rate * time_delta
		return self.value

	def limit(self): #could be functions, but apparently, this way is faster
		if self.value < 0:
			self.value = 0
		elif self.value > 100:
			self.value = 100

class Status:
	def __init__(self):
		if DEBUG == True:
			self.energy = Stat(100, 0.5) #Matt: maybe 1 to make it always important? Gryc: No, because then it starves to death in its sleep.
			self.hunger = Stat(0, 0.5)
			self.happiness = Stat(100, 0.5)
			self.social = Stat(100, 0.5)
		else:
			self.energy = Stat(100, random.random())
			self.hunger = Stat(0, random.random())
			self.happiness = Stat(100, random.random())
			self.social = Stat(100, random.random())
		self.bladder = Stat(0, self.hunger.rate+0.1)
		if self.bladder.weight > 1:
			self.bladder.weight = 1

	def __str__(self):
		s = 'energy=%s,' % self.energy.get()
		s += 'hunger=%s,' % self.hunger.get()
		s += 'bladder=%s,' % self.bladder.get()
		s += 'happiness=%s,' % self.happiness.get()
		s += 'social=%s' % self.social.get()
		return s

class Pet:
	name = ''
	owner = ''
	imagespath = ''
	sleeping = False
	sleep_time = 0
	sleep_threshold = 80 #how many secs it takes to reach 'deep sleep'
	action = 'wander'
	speed = 1 #times normal speed
	rhythm_position = 0 #pet's circadian rhythm position
	rhythm_direction = 'up' #pet's circadian rhythm direction
	away = False #set to True if the owner is afk, set by screensaver coming active
	last_time = 0
	light = False
	critical_stat = None

	def __init__(self, name='', owner='', imagespath=''):
		self.resetStatus()
		self.name = name
		self.owner = owner
		self.imagespath = imagespath
		self.last_time = time.time()
		self.light = True #flip on the light switch!
		print time.time()
		self.speed = 1 #Matt: this will _always_ be 1, it means 1:1 realtime
		if DEBUG == True:
			self.speed = 10 #Speeds it up so we can see where it's going | Matt: actually it speeds it up :S not sure what this comment is supposed to be... (10x realtime) | Gryc: Sorry, I was confused ^^;

	def resetStatus(self):
		self.status = Status()
		st = self.status
		st.energy.rate = -1
		st.hunger.rate = 1
		st.bladder.rate = 1
		#st.happiness.rate = -1 #DEBUG Gryc: Do we need these two still here? | Matt: yes, they're temporarily disabled because the mental stats are buggy still
		#st.social.rate = -1 #DEBUG

	def lightToggle(self):
		self.light = not self.light
		if self.light: print 'Light is now on!'
		else: print 'Light is turned off'

	def feed(self):
		if DEBUG is True:
			self.status.hunger -= 10
		else:
			self.status.hunger -= random.randrange(10,20)

	def sleep(self,bad=False):
		print 'Going to sleep'
		self.sleeping = True
		self.sleep_time = time.time()
		if bad:
			if DEBUG is True:
				self.status.happiness -= 25
			else:
				self.status.happiness -= random.randrange(15, 30)
			print 'Pet is so tired it collapsed!'

	def wake(self,bad=False):
		print 'Woke up'
		self.sleeping = False
		self.sleep_time = 0
		if bad:
			if DEBUG is True:
				self.status.happiness -= 25
			else:
				self.status.happiness -= random.randrange(15, 30)
			print 'Pet woke up grumpily from sleep!'

	def poop(self,bad=False):
		self.status.bladder -= self.status.bladder.get()
		if bad:
			if DEBUG is True:
				self.status.happiness -= 25
			else:
				self.status.happiness -= random.randrange(15, 30)

			if DEBUG is True:
				self.status.social -= 25
			else:
				self.status.social -= random.randrange(15, 30)
			print 'Pet had to go so badly it couldn\'t control itself!'

	def updateRates(self):
		amount = 1
		inv_amount = 1
		if self.sleeping:
			t = self.sleep_threshold

			if DEBUG is True:
				rest_quality = time.time() - self.sleep_time + 10
			else:
				rest_quality = time.time() - self.sleep_time + random.randrange(5, 15)

			if rest_quality > t:
				rest_quality = t
			rest_quality *= self.light

			amount = rest_quality/t + 0.75 # Generally speaking, you dont spend more time sleeping than you do awake.

			self.status.energy.rate = amount
			inv_amount = 1/amount
			print 'sleep values:\nam: %s inv_am: %s' % (amount, inv_amount)
		else:
			self.status.energy.rate = -amount
		self.status.hunger.rate = inv_amount

	def tick(self):

		last_time = self.last_time
		this_time = time.time()
		time_delta = this_time - last_time #Matt: use this for measuring how much time passed between now and the last update :) PS its in seconds
		self.last_time = this_time #Matt: this should be ok, keeps it out of our way for now
		#print time_delta

		time_delta *= self.speed

		st = self.status

		self.checkStatus(time_delta)

		self.updateStatus()

		#update the status rates and run the ticks
		self.updateRates()
		st.energy.tick(time_delta)
		st.hunger.tick(time_delta)
		st.bladder.tick(time_delta)
		st.social.tick(time_delta)
		st.happiness.tick(time_delta)

		if DEBUG is True:
			if st.hunger.value >= 50:
				self.feed()

		self.checkDeath()

		if DEBUG is True:
			print self.status
		else:
			print self.status # Gryc: Cuz I'm lazy :P

	def checkStatus(self,time_delta):
		st = self.status

		energy = st.energy.get(time_delta)
		hunger = st.hunger.get(time_delta)
		bladder = st.bladder.get(time_delta)
		happiness = st.happiness.get(time_delta)
		social = st.social.get(time_delta)

		statweight = []

		#Gryc: We do need some randomness on when its stats are in need of attention though
		if self.sleeping:
			if self.light and random.randrange(0,50) == 10: #woke up
				self.wake(bad=True)
			elif energy > 90:
				self.wake()
		elif energy <= 10:
			self.sleep(bad=True) #force a sleep and make it unhappy
		elif energy <= (40): #+random.randrange(40, 60)):
			statweight.append(('energy', st.energy.weight))

		if hunger >= 80 and self.sleeping:
			self.wake(bad=True)
		if hunger >= (60): #+random.randrange(-20, 20)):
			statweight.append(('hunger', st.hunger.weight))

		if bladder >= 90:
			self.poop(bad=True) #force a poop :P
		elif bladder >= (85): #+random.randrange(-30, 10)):
			statweight.append(('bladder', st.bladder.weight))

		if happiness <= (70): #+random.randrange(-20, 20)):
			statweight.append(('happiness', st.happiness.weight))

		if social <= (70): #+random.randrange(-20, 20)):
			statweight.append(('social', st.social.weight))

		if len(statweight):
			statweight.sort(lambda x,y: cmp(x,y[1]))
			self.critical_stat = statweight[0][0]
			print 'New critical: %s' % statweight[0][0]
		else:
			self.critical_stat = None

	def updateStatus(self):
		cr_st = self.critical_stat

		if cr_st == 'energy' and not self.sleeping:
			if self.light:
				self.action = 'begforsleep'
			else: #enter sleep
				self.sleep()
		elif cr_st == 'hunger':
			self.action = 'begforfood'
		elif cr_st == 'bladder':
			self.poop()
			self.action = 'poop'
		elif cr_st == 'happiness':
			if DEBUG is True:
				self.status.happiness += 10 #PLACEHOLDER
			else:
				self.status.happiness += random.randrange(4,8) #PLACEHOLDER
			self.action = 'begforplay'
		elif cr_st == 'social':
			if DEBUG is True:
				self.status.social += 10 #PLACEHOLDER
			else:
				self.status.social += random.randrange(4,8) #PLACEHOLDER
			self.action = 'begforsocial'
		else:
			self.action = 'wander'

		cr_stat = None #critical stat is no longer critical

		#round off the statistics
		self.status.energy.limit()
		self.status.hunger.limit()
		self.status.bladder.limit()
		self.status.happiness.limit()
		self.status.social.limit()

	def checkDeath(self):
		st = self.status
		if st.energy.value <= 0:
			print 'pet dies from exhaustion.'
			print time.time()
			exit()
		if st.hunger.value >= 100:
			print 'pet starves to death.'
			print time.time()
			exit()
		if st.bladder.value >= 100:
			print 'pet\'s innards exploded.'
			print time.time()
			exit()
		if st.happiness.value <= 0:
			print 'pet ran away from home.'
			print time.time()
			exit()
		if st.social.value <= 0:
			print 'pet ran away to join the flying circus.' #that's a Monty Python joke by the way, har har har
			print time.time()
			exit()

def pyvirtualpet_test():
	DEBUG = True
	random.seed(time.time())
	pet = Pet()

	clock = pygame.time.Clock()
	tickcount = 0
	print
	cats = ('action','energy','hunger','bladder','happines','social','ticks')
	frm = '%8s |'*7
	head = frm % cats
	frm = '%8s |%8.2f |%8.2f |%8.2f |%8.2f |%8.2f |%8.0f'
	st = pet.status
	while True:
		tickcount += 1
		clock.tick(5)
		pet.tick()
		s = frm % ( pet.action[:8], st.energy.get(), st.hunger.get(), st.bladder.get(), st.happiness.get(), st.social.get(), tickcount)
		####print '\r'+s,
		print '_'*len(head)
		print head
		print s

if __name__=='__main__': pyvirtualpet_test()
