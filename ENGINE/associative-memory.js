const unique = values => [...new Set((Array.isArray(values) ? values : []).map(value => String(value ?? "").trim()).filter(Boolean))];
const overlap = (a,b) => {
  const right = new Set(b);
  return a.filter(value => right.has(value)).length;
};
function signals(record) {
  return {
    keywords: unique(record?.keywords),
    tags: unique(record?.tags),
    libraries: unique(record?.library_refs),
    sources: unique(record?.source_ids),
    related: unique(record?.related_record_ids)
  };
}
function similarity(a,b) {
  const x=signals(a),y=signals(b);
  const shared={
    keywords:overlap(x.keywords,y.keywords),
    tags:overlap(x.tags,y.tags),
    libraries:overlap(x.libraries,y.libraries),
    sources:overlap(x.sources,y.sources),
    explicit: x.related.includes(String(b?.record_id ?? b?.id ?? "")) || y.related.includes(String(a?.record_id ?? a?.id ?? ""))
  };
  const score=shared.explicit?1:Math.min(1,shared.keywords*.08+shared.tags*.16+shared.libraries*.24+shared.sources*.1);
  return {score,shared};
}

/** One-hop spreading activation over curated metadata only; no content is executed. */
export function spreadNerveActivation(records, seeds, options = {}) {
  if (!Array.isArray(records) || !Array.isArray(seeds)) return {records:[],edges:[]};
  const maxNeighbors=Math.max(0,Math.min(12,Number(options.maxNeighbors)||6));
  const threshold=Math.max(0.1,Math.min(1,Number(options.threshold)||0.24));
  const byId=new Map(records.map(record=>[String(record.record_id ?? record.id ?? ""),record]));
  const seedIds=new Set(seeds.map(seed=>String(seed.id ?? seed.record_id ?? "")));
  const neighbors=[];
  const edges=[];
  for(const seedId of seedIds){
    const seed=byId.get(seedId);
    if(!seed)continue;
    const candidates=[];
    for(const candidate of records){
      const id=String(candidate.record_id ?? candidate.id ?? "");
      if(!id||seedIds.has(id))continue;
      const match=similarity(seed,candidate);
      if(match.score>=threshold)candidates.push({record:candidate,score:match.score,shared:match.shared,from:seedId});
    }
    candidates.sort((a,b)=>b.score-a.score||String(a.record.record_id??a.record.id).localeCompare(String(b.record.record_id??b.record.id)));
    for(const item of candidates.slice(0,maxNeighbors)){
      const id=String(item.record.record_id ?? item.record.id);
      const prior=neighbors.find(value=>value.id===id);
      if(prior){prior.score=Math.max(prior.score,item.score);prior.activation_sources.push(item.from);}
      else neighbors.push({id,record:item.record,score:item.score,activation_sources:[item.from],shared:item.shared});
      edges.push({from:item.from,to:id,weight:item.score,shared:item.shared});
    }
  }
  neighbors.sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
  return {records:neighbors,edges,seed_count:seedIds.size,expanded_count:neighbors.length,mode:"one_hop_metadata_association"};
}
