import xmpp

login = '' # @gmail.com
pwd   = ''

cnx = xmpp.Client('jabber.org')
cnx.connect( server=('jabber.org',5223) )

cnx.auth(login,pwd, 'botty')

cnx.send( xmpp.Message( "" ,"Hello World form Python" ) )