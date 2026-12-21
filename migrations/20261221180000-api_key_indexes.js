const keyIndex = "api_key_lookup";
const ownerIndex = "api_key_owner";

module.exports = {
  async up(db) {
    const keys = db.collection("apikeys");
    await keys.createIndex({ key: 1 }, { name: keyIndex, unique: true });
    await keys.createIndex({ referenceId: 1 }, { name: ownerIndex });
  },
  async down(db) {
    const keys = db.collection("apikeys");
    await keys.dropIndex(keyIndex);
    await keys.dropIndex(ownerIndex);
  },
};
