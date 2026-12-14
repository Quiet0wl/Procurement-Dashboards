// Local copy of the last loaded data (IndexedDB) so the dashboard draws instantly on the next visit.
(function(){
  var DB_NAME = 'nukhbawi-cache', STORE = 'kv';
  var MAX_AGE = 30 * 24 * 60 * 60 * 1000;
  var dbPromise = null;

  function open(){
    if(dbPromise) return dbPromise;
    dbPromise = new Promise(function(resolve){
      try{
        var req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = function(){ req.result.createObjectStore(STORE); };
        req.onsuccess = function(){ resolve(req.result); };
        req.onerror = function(){ resolve(null); };
        req.onblocked = function(){ resolve(null); };
      }catch(e){ resolve(null); }
    });
    return dbPromise;
  }

  function run(mode, fn){
    return open().then(function(db){
      if(!db) return null;
      return new Promise(function(resolve){
        try{
          var tx = db.transaction(STORE, mode);
          var req = fn(tx.objectStore(STORE));
          tx.oncomplete = function(){ resolve(req && 'result' in req ? req.result : true); };
          tx.onerror = tx.onabort = function(){ resolve(null); };
        }catch(e){ resolve(null); }
      });
    });
  }

  window.AppCache = {
    get: function(key, version){
      return run('readonly', function(s){ return s.get(key); }).then(function(v){
        if(!v || v.version !== version || !v.data) return null;
        if(Date.now() - (v.savedAt || 0) > MAX_AGE) return null;
        return v.data;
      });
    },
    set: function(key, version, data){
      return run('readwrite', function(s){ return s.put({ version: version, savedAt: Date.now(), data: data }, key); });
    },
    clearAll: function(){
      return run('readwrite', function(s){ return s.clear(); });
    }
  };
})();
