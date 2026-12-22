-- Server part, runs in the tablet sandbox: tablet.net, tablet.notify, tablet.t, math/string/table, print.
-- tablet.t( key, ... ) sends a key of locales/<lang>.json: every player sees it in their own language.
local count, last = 0, nil

tablet.net.receive( "get", function( ply )
    tablet.net.send( ply, "count", { count = count, last = last } )
end )

tablet.net.receive( "click", function( ply )
    count = count + 1
    last = ply:Nick()
    tablet.net.send( nil, "count", { count = count, last = last } )
    if count % 10 == 0 then tablet.notify( nil, tablet.t( "title" ), tablet.t( "milestone", count ) ) end
end )

print( "counter ready" )
